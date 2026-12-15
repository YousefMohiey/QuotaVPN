//! HTTPS client for the card management API.
//!
//! The secret stays in this process and is never part of a command line or a
//! log. The body carries the UUID, timestamp, nonce and signature, all of which
//! the server re-derives before it changes anything.

use quotacards::qvreg;
use sha2::{Digest, Sha256};
use std::time::Duration;

pub async fn call(op: &str, uuid: &str) -> Result<String, String> {
    call_with_timeout(op, uuid, 20).await
}

/// A status check is a UI action and must not hold the row for twenty seconds
/// on a network that drops the port. Registration and revocation keep the
/// longer budget because they change the server.
pub async fn call_with_timeout(op: &str, uuid: &str, seconds: u64) -> Result<String, String> {
    let secret = crate::credentials::secret_for(uuid)?;
    let ts = qvreg::now_ts();
    let nonce = qvreg::nonce();
    let sig = qvreg::sign(&secret, op, uuid, ts, &nonce);
    let url = qvreg::url_for(qvreg::DEFAULT_API_BASE, op)?;
    let body = qvreg::request_body(op, uuid, ts, &nonce, &sig);

    let client = reqwest::Client::builder()
        .timeout(Duration::from_secs(seconds))
        .build()
        .map_err(|e| format!("card client: {e}"))?;
    let response = client
        .post(url)
        .header("content-type", "application/json")
        .body(body)
        .send()
        .await
        .map_err(|e| format!("could not reach the card server: {e}"))?;
    let code = response.status().as_u16();
    let payload = response.text().await.unwrap_or_default();
    qvreg::map_response(code, &payload)
}

/// Blocking wrapper for the headless flags, which run before Tauri starts.
pub fn call_blocking(op: &str, uuid: &str) -> Result<String, String> {
    let runtime = tokio::runtime::Builder::new_current_thread()
        .enable_all()
        .build()
        .map_err(|e| format!("card runtime: {e}"))?;
    runtime.block_on(call(op, uuid))
}

/// Stable hash for this Windows install. The server maps it to one included
/// card so a reinstall returns the same card instead of consuming another
/// slot. Only the SHA-256 hash leaves the PC, never the machine GUID.
pub fn install_device_id() -> String {
    let seed = {
        #[cfg(windows)]
        {
            machine_guid().unwrap_or_else(|| quotacards::config::AppConfig::device_secret())
        }
        #[cfg(not(windows))]
        {
            quotacards::config::AppConfig::device_secret()
        }
    };
    let mut h = Sha256::new();
    h.update(b"quotavpn-provision-v1:");
    h.update(seed.as_bytes());
    let out = h.finalize();
    out.iter().map(|b| format!("{b:02x}")).collect()
}

#[cfg(windows)]
fn machine_guid() -> Option<String> {
    use windows::core::PCWSTR;
    use windows::Win32::Foundation::ERROR_SUCCESS;
    use windows::Win32::System::Registry::{RegGetValueW, HKEY_LOCAL_MACHINE, RRF_RT_REG_SZ};

    fn wide(s: &str) -> Vec<u16> {
        s.encode_utf16().chain(std::iter::once(0)).collect()
    }
    let sub = wide("SOFTWARE\\Microsoft\\Cryptography");
    let name = wide("MachineGuid");
    let mut buf = [0u16; 128];
    let mut size = (buf.len() * 2) as u32;
    let st = unsafe {
        RegGetValueW(
            HKEY_LOCAL_MACHINE,
            PCWSTR(sub.as_ptr()),
            PCWSTR(name.as_ptr()),
            RRF_RT_REG_SZ,
            None,
            Some(buf.as_mut_ptr().cast()),
            Some(&mut size),
        )
    };
    if st != ERROR_SUCCESS {
        return None;
    }
    let len = ((size as usize / 2).saturating_sub(1)).min(buf.len());
    let value = String::from_utf16_lossy(&buf[..len]).trim().to_string();
    (!value.is_empty()).then_some(value)
}

/// Ask the card server for this install's included card. No card secret is
/// compiled into the app: the server creates a fresh UUID, adds it to Xray and
/// returns the management secret once over HTTPS.
pub async fn provision() -> Result<(String, Vec<u8>), String> {
    let body = serde_json::json!({
        "op": "provision",
        "app": "quotavpn",
        "device": install_device_id(),
    })
    .to_string();
    let url = format!("{}/v1/provision", qvreg::DEFAULT_API_BASE);
    let client = reqwest::Client::builder()
        .timeout(Duration::from_secs(20))
        .build()
        .map_err(|e| format!("card client: {e}"))?;
    let response = client
        .post(&url)
        .header("content-type", "application/json")
        .body(body)
        .send()
        .await
        .map_err(|e| format!("could not reach the card server: {e}"))?;
    let code = response.status().as_u16();
    let payload = response.text().await.unwrap_or_default();
    let value: serde_json::Value =
        serde_json::from_str(&payload).unwrap_or(serde_json::Value::Null);
    let err = value.get("error").and_then(|v| v.as_str()).unwrap_or("");
    if code != 200 || value.get("ok").and_then(|v| v.as_bool()) != Some(true) {
        return Err(match err {
            "server is full" => {
                "The included card server is full right now. Add your own card or try again later."
                    .into()
            }
            "rate limited" => {
                "Too many card requests from this network. Add your own card or try again later."
                    .into()
            }
            other if !other.is_empty() => {
                format!("The included card could not be fetched: {other}.")
            }
            _ => format!("The included card could not be fetched (HTTP {code})."),
        });
    }
    let uuid = value
        .get("uuid")
        .and_then(|v| v.as_str())
        .and_then(qvreg::canonical_uuid)
        .ok_or("the card server returned an invalid card id")?;
    let secret_text = value
        .get("secret")
        .and_then(|v| v.as_str())
        .ok_or("the card server returned no management credential")?;
    let secret = qvreg::secret_from_hex(secret_text)?;
    Ok((uuid, secret))
}

#[cfg(test)]
mod tests {
    #[test]
    fn device_id_is_a_stable_64_hex_hash() {
        let a = super::install_device_id();
        let b = super::install_device_id();
        assert_eq!(a, b);
        assert_eq!(a.len(), 64);
        assert!(a.chars().all(|c| c.is_ascii_hexdigit()));
    }
}
