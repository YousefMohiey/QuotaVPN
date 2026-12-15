# qvreg `/v1/provision`: included card endpoint

Deployed on `quotavpn.duckdns.org:8444` on 15 December 2026. The server source
lives at `/opt/qvreg/api.py` on the VPS; the pre-change copy is
`/opt/qvreg/api.py.bak-20261215`. The client side is `cardapi::provision` and the
`provision_card` Tauri command.

## Contract

`POST https://quotavpn.duckdns.org:8444/v1/provision`

```json
{"op": "provision", "app": "quotavpn", "device": "<64 lowercase hex>"}
```

Success:

```json
{"ok": true, "uuid": "<card uuid>", "secret": "<64 hex>", "state": "active", "reused": false}
```

- `uuid` is a fresh random UUID, added to the VLESS 443 inbound through
  `qv-xray-client add` before the response is sent.
- `secret` is the per-card management secret (the same value `qv-provision`
  issues); the app seals it with DPAPI and never prints it.
- The same `device` hash returns the same active card and secret with
  `reused: true`, without adding another Xray client. A revoked mapping falls
  through and creates a new card.
- No card secret or shared app secret is compiled into the binary. The app
  hashes the Windows Machine GUID with a static salt; only the SHA-256 hash is
  sent.

## Limits

- `PROV_IP_LIMIT = 12` new/reused cards per public IP per hour.
- `PROV_ALL_LIMIT = 100` new/reused cards per hour across the service.
- `PROV_CAP = 280` active cards in `devices.json`; above it the endpoint
  answers 503 `server is full`.
- Device map lives in `/opt/qvreg/provision_devices.json` (mode 600, owned by
  `qvreg`).

## Deploy

```bash
scp api.py ubuntu@80.225.89.162:/home/ubuntu/api.py.new
ssh ubuntu@80.225.89.162 \
  "python3 -m py_compile /home/ubuntu/api.py.new && \
   sudo cp -a /opt/qvreg/api.py /opt/qvreg/api.py.bak-20261215 && \
   sudo install -o qvreg -g qvreg -m 644 /home/ubuntu/api.py.new /opt/qvreg/api.py && \
   sudo systemctl restart qvreg && systemctl is-active qvreg"
```

Existing `/v1/register`, `/v1/status` and `/v1/revoke` are unchanged.

The current active cards can be listed with `sudo qv-provision list`; revoke
one with `sudo qv-provision revoke <uuid>` (which also removes its Xray entry).
