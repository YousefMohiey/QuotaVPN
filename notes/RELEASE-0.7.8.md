# QuotaVPN 0.7.8

Windows-only update. The phone stays on 0.7.5; no APK is published with this
release.

## Included card on a fresh PC

- A clean install now gets a ready card automatically on first launch. The app
  shows "Setting up your card..." while it asks the card server for this PC's
  included card, then Home is ready to Connect.
- No card UUID or management secret is compiled into the app. The server
  creates a unique card per install, adds the UUID to Xray, and returns the
  management secret once over HTTPS. The secret is sealed with DPAPI for the
  current Windows user.
- The request carries a SHA-256 device hash derived from the Windows Machine
  GUID. A reinstall on the same PC receives the same card instead of consuming
  another slot. The raw machine GUID never leaves the PC.
- Server side: a new `/v1/provision` endpoint, rate-limited per IP and globally
  with a 280 active-card cap. Existing `/v1/register`, `/v1/status` and
  `/v1/revoke` stay unchanged.

## Cards and Add card

- Settings > Cards lists every card on this PC: the included card and any card
  added from a `qv1:` line. The active card is the one Connect uses.
- Add card opens the qv1 paste dialog; Replace / Repair updates a card's
  management credential; Remove uses a two-step confirmation.
- Home shows Get included card and Add card when no card is present (for
  example after removing every card), and a successful add or repair returns
  to Home.
- The Home preset switch changes the active card's SNI; it no longer swaps to
  another card behind the user's back.

## Settings layout

- Settings is split into six categories: Appearance, App, Cards, Connection,
  Updates and Links. Wide windows show a category index beside one surface;
  narrow windows show a 3 by 2 category grid above the surface.
- No more one long scroll of unequal sections. Each category has a short
  description and its own rows; links to GitHub and the Quota website live under
  Links. Arabic changes text direction only, the layout stays unmirrored.

## Engine asset restored

- The `engine-awg-1141` release asset had been deleted while its tag remained,
  so a clean PC could not download the tunnel engine: the app got a 404 page
  and reported a hash mismatch. Rebuilt sing-box 1.14.1 with AmneziaWG from
  `hoaxisr/amnezia-box` tag `1.14.1-awgm.17` for Windows amd64 using the
  project's `DEFAULT_BUILD_TAGS_WINDOWS`, packaged it as
  `engine-awg-1141.zip`, and re-uploaded it to the `engine-awg-1141`
  pre-release.
- `ENGINE_SHA256` is now
  `78a2b82806ab37ae3a2763eab981e01de54c3432d7e4fd7a9ed309b34d2275ee`. The
  engine and Wintun `curl` calls use `-f`, so a missing asset reports a failed
  download instead of hashing a 404 page.

## Verification

- `cargo test` in the workspace: 140 passed.
- Installer scanned with Defender `MpCmdRun.exe -Scan -ScanType 3`: no threats.
- Included-card provision tested against the live API (first call creates,
  second call with the same device returns the same card, revoke removes it).
- Real app tested on a clean profile: included card appears and connects.
