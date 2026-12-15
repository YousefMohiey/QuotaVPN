# QuotaVPN 0.7.7

Windows-only update. The phone stays on 0.7.5; no APK is published with this
release.

## Included card on a fresh PC

- A clean install gets a ready card automatically on first launch. The app
  shows "Setting up your card..." while it asks the card server for this PC's
  included card, then Home is ready to Connect.
- No card UUID or management secret is compiled into the app. The server
  creates a unique card per install, adds the UUID to Xray, and returns the
  management secret once over HTTPS. The secret is sealed with DPAPI for the
  current Windows user.
- The request carries a SHA-256 device hash derived from the Windows Machine
  GUID. A reinstall on the same PC receives the same card instead of consuming
  another slot. The raw machine GUID never leaves the PC.
- Server side: `/v1/provision` is rate-limited per IP and globally with a 280
  active-card cap. Existing `/v1/register`, `/v1/status` and `/v1/revoke` stay
  unchanged. Contract and deploy steps: `notes/QVREG-PROVISION.md`.

## Cards and Add card

- Settings > Cards lists every card on this PC: the included card and any card
  added from a `qv1:` line. The active card is the one Connect uses.
- Add card opens the qv1 paste dialog; Replace / Repair updates a card's
  management credential; Remove uses a two-step confirmation.
- Home shows Get included card and Add card when no card is present, and a
  successful add or repair returns to Home.
- The Home preset switch changes the active card's SNI; it no longer swaps to
  another card behind the user's back.

## Settings

- Settings keeps the single main rail. Sections are a horizontal row of tabs
  at the top of the page (Appearance, App, Cards, Connection, Updates, Links),
  with one panel below; there is no second sidebar.
- Rows use flexible heights and wrap their controls, so 110%, 125% and 150%
  interface scales no longer overlap text. The theme grid drops to four
  columns below the widest breakpoint so palette names stay readable.
- GitHub (`github.com/YousefMohiey`) and the Quota website (`quotavpn.app`) live
  under Links. Arabic changes text direction only; the layout stays
  unmirrored.

## Keyboard

- Space no longer toggles Connect/Disconnect. The Home dial, the Voice plate
  and the Spaces connect/stop buttons ignore Space while focused; Enter and a
  click still activate them. Valorant players can press Space without flipping
  the tunnel.

## Engine asset restored

- The `engine-awg-1141` release asset had been deleted while its tag remained,
  so a clean PC could not download the tunnel engine. Rebuilt sing-box 1.14.1
  with AmneziaWG from `hoaxisr/amnezia-box` tag `1.14.1-awgm.17` for Windows
  amd64 using the project's `DEFAULT_BUILD_TAGS_WINDOWS`, packaged it as
  `engine-awg-1141.zip`, and re-uploaded it to the `engine-awg-1141`
  pre-release.
- `ENGINE_SHA256` is now
  `42b57bdbab94b5b97f4ac1268617556cb98d394d705589d7ad7abaf24098da8f`. The build
  adds `with_awg` to the Windows tags so the AmneziaWG endpoint is included. The
  engine and Wintun `curl` calls use `-f`, so a missing asset reports a failed
  download instead of hashing a 404 page.

## Verification

- `cargo test` in the workspace: 140 passed.
- Installer scanned with Defender `MpCmdRun.exe -Scan -ScanType 3`: no threats.
- Included-card provision tested against the live API (first call creates,
  second call with the same device returns the same card, revoke removes it).
- Real app tested on a clean profile: included card appears, the engine and
  Wintun download from scratch, and the tunnel carries traffic.
