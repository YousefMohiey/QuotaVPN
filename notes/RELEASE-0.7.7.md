# QuotaVPN 0.7.7

Windows-only update. The phone stays on 0.7.5; no APK is published with this
release. Re-published with a new build stamp after the first 0.7.7 upload was
withdrawn.

## Links and return to Home

- Settings > Links shows **GitHub** (`github.com/YousefMohiey`) and the
  **Quota website** (`quotavpn.app`). Both open in the default browser.
- A successful Add card or Repair card action returns the app to Home, ready
  to connect, instead of leaving the user in Settings.

## Card setup and repair

- A freshly installed PC now has an **Add card** button on Home. It opens the
  same dialog as Settings > Card and accepts the `qv1:` line (with or without
  the `vless://` link). The secret is sealed to the Windows user; the card
  appears and Connect works without editing files by hand.
- Settings > Card shows the active card and whether this Windows user has its
  management credential: present, missing, or unreadable. **Repair** / **Replace
  credential** stores a fresh `qv1:` line for that card and marks it for a
  server check on the next connect.
- A missing credential is no longer reported as if the card itself were bad.
  The tunnel failure stays first; the message says whether the credential is
  missing or cannot be opened for this Windows user.

## Tunnel reliability

- The connect path waits up to ten seconds for the TUN routes instead of six,
  and retries once when the engine is alive with a failed adapter.
- The Voice helper polls for fifteen seconds after a slow start and adopts the
  session when the routes land instead of leaving a stale error under an off
  plate.
- The VLESS outbound now dials the server's resolved IPv4 address, the same as
  Hysteria2 and WireGuard. The engine no longer depends on its own direct DNS
  lookup for the data plane.
- A failed engine DNS lookup is reported as its own stage instead of reading
  as a reachable server or a TLS fault.

## Verification

- `cargo test`: all tests pass, including the engine-DNS stage test.
- `npm run build` in `desktop/ui-next`: clean.
- Installer scanned with Defender `MpCmdRun.exe -Scan -ScanType 3`: no threats.
- Feed and release: `v0.7.7`, build stamp in `QuotaVPN.exe`, signature in
  `latest.json`.
