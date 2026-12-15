# QuotaVPN - notes for coding agents

The long-form handoff (system map, flows, code map, build and release, traps) is in
`notes/HANDOFF.md`. Read it before changing anything structural.

A VPN client for Windows and Android that routes per-app and per-quota traffic
through a personal Xray/VLESS server. Both apps carry all three transports:
Standard (VLESS), WireGuard (UDP/53) and Hysteria2 (UDP/443). WE's DPI drops plain
WireGuard handshakes from Egypt, so the desktop's WireGuard is AmneziaWG (obfuscated
WireGuard on a forked engine) and connects from there; Hysteria2 is the other
Egypt-proof UDP transport. The phone still runs stock libbox and cannot speak AWG.

## Layout

- `src/` - core Rust: `vpn.rs` (routing rules, per-app policy, WireGuard/Hysteria helpers),
  `qcreg.rs` (pure `qc1:` credential parsing, HMAC signing and request shape), protocol code shared
  by both apps. `server.rs` and `ssh.rs` sit behind the `legacy-ssh` feature: the phone still uses
  them, the Windows app turns the feature off so `russh` never enters its binary.
- `desktop/src-tauri/` - the Windows app: Tauri 2 backend, commands in `src/lib.rs`
  (tray, single instance, signed updater, `tunnel_*`, `import_credential`, `card_status`,
  `forget_card`, `copy_card`, `set_card_sni`). Card credentials live in
  `src/credentials.rs` (DPAPI-sealed map) and the HTTPS client is `src/cardapi.rs`.
- `desktop/ui-next/` - the Windows UI. React 19 + TypeScript + Vite + Tailwind v4 +
  shadcn/ui + Motion + Lucide. This is the shipping UI.
- `desktop/ui/` - the old vanilla UI, kept only as a reference for behaviours the user liked.
- `android/tauri-app/` - Tauri 2 Android app, Kotlin `VpnService`, phone UI in `ui/`
  (vanilla HTML/CSS/JS, not React).
- `android/tauri-plugin-qctunnel/` - the native tunnel plugin, ships `libs/libbox.aar` (27 MB, prebuilt, do not delete).
- `tools/` - `make-icons.py` (all icon sets, desktop + android), `android-icons.py` (the Android
  launcher mipmaps, run by `build-apk.sh`), `build-apk.sh`, `sync-mobile-assets.sh`.
- `docs/` - `STATUS.md` tracks the current state; read it first.

## Build and verify

Windows, run from git-bash. The toolchain this project was developed against:
`C:/Tools/mingw_extract/mingw64/bin` (MinGW), Android SDK + NDK 28.2.13676358,
`JAVA_HOME` at a JDK 23, Node 22, `tauri-cli` 2.11.4.

- UI: `cd desktop/ui-next && npm install && npm run build`. `beforeBuildCommand` also runs this,
  but a clean UI build before packaging is still the habit that catches a stale `dist`.
- Desktop app: `cd desktop/src-tauri && cargo build --release` (the MSVC host target, which is
  what the release workflow uses). The release workflow on `windows-latest` is the canonical
  build. The GNU target still compiles but currently fails at link: on a Windows MSVC host
  `embed-resource` uses `rc.exe` and writes a `.res` file named `resource.lib`, which MinGW's
  `ld` refuses. Do not treat that as a code failure. Copy `WebView2Loader.dll` next to the exe
  to run a bare build, or use the installer.
- Installer: from `desktop/`,
  `node ../android/tauri-cli-npm/node_modules/@tauri-apps/cli/tauri.js build --bundles nsis`
  with `TAURI_SIGNING_PRIVATE_KEY` and `TAURI_SIGNING_PRIVATE_KEY_PASSWORD` set and NSIS on PATH.
  For a private build without the updater key, add
  `--config <file>` where the file contains `{"bundle":{"createUpdaterArtifacts":false}}`.
  Produces `bundle/nsis/QuotaVPN_<version>_x64-setup.exe` plus its `.sig` when signing is on.
- Updater feed: write `latest.json` as UTF-8 without BOM. PowerShell's `Set-Content -Encoding utf8`
  adds a BOM on 5.1, `serde_json` then fails, and the experimental check reports `offered=none`
  even though the file looks correct. Use
  `[IO.File]::WriteAllText($path, $json, (New-Object Text.UTF8Encoding($false)))` and confirm the
  first bytes are `7B`, not `EF BB BF`.
- Phone: `bash tools/build-apk.sh` (needs `ANDROID_HOME`, and `cygpath` before any native SDK `.exe`).
- Icons: `python tools/make-icons.py`. It trims the master to its content box and verifies every frame;
  run it after touching `res/app-icon-src.png` only.

## Conventions that matter

- **React stack is mandatory for the desktop UI.** Before adding a component, check shadcn/ui;
  before hand-rolling an animation, check Motion. Do not add another UI library.
- **No dropdown menus.** Choices use the searchable list picker (`components/PickerDialog.tsx`)
  with a check on the current value.
- **Theme**: Quota uses the approved flat dark steps (`#000000`, `#181818`, `#1F1F1F`,
  `#272727`); Catppuccin, Tokyo Night, Nord, Dracula, Gruvbox, Rosé Pine and One Dark use their
  official dark palettes. No background gradients (`index.css` tokens, `.scene` grain only);
  `.glass*` is for dialogs and popovers, not every pane. Eight palettes live in
  `src/state/theme.tsx` and `index.css`; they change surfaces, text, lines and accent together,
  not just the accent. They are chosen in Settings > Appearance only, never in the rail. The
  picker is a row of palette orbs, not fake mini-windows. A custom primary colour can override
  the preset accent, and the real in-app icon follows it. The interface font is a user choice
  from Inter, Geist, Manrope, IBM Plex Sans, Archivo, JetBrains Mono and the installed Windows
  faces; Inter is the default, Geist Mono stays for addresses and latency. No italics. Phosphor
  is the only icon set, at the regular weight. Keep `backdrop-filter` free of the `-webkit-` twin:
  Vite's minifier keeps only that one and Chromium then ignores it, killing the blur.
- **All user-visible strings go through `src/lib/i18n/{en,ar}.ts`** (formal Modern Standard Arabic,
  RTL). Never mirror the layout in Arabic, only the text direction.
- **Never emit em-dashes** in code, UI strings, or docs. Plain hyphens only. The user treats
  anything else as an obvious tell.
- **The Windows manifest is not optional.** It carries the requested execution level and the
  Common-Controls 6 dependency. Without it the exe binds comctl32 v5, `TaskDialogIndirect` does not
  exist there, and the app dies with "Entry Point Not Found" before it draws a window: that is what
  shipped as 0.6.6. `desktop/src-tauri/build.rs` hands `res/quotacards.manifest` to
  `tauri_build::WindowsAttributes::app_manifest`, which compiles it with whatever the toolchain has
  (rc.exe on MSVC, windres on GNU). Do not compile it by hand again, and the release job greps the
  built exe for the dependency before it publishes.
- **Version lives in four files**: `desktop/src-tauri/{tauri.conf.json,Cargo.toml}` and
  `android/tauri-app/src-tauri/{tauri.conf.json,Cargo.toml}`. A normal release bumps all four
  together. The desktop is 0.7.7; the phone is 0.7.5. The phone still compiles the legacy SSH
  control plane (`legacy-ssh`) until its own credential migration lands; do not bump the phone
  to a version that has no tested APK behind it. The desktop stable is 0.7.7, built on the 0.7.6
  packaging without the TAP driver in the installer: the first 0.7.6 setup carried the kernel
  driver and Defender's Bearfoos heuristic deleted it, so the app now downloads the hash-pinned,
  Microsoft-attestation-signed TAP package on the first Spaces connect. The certificate is still
  self-signed, so SmartScreen may warn, but the driver-in-installer pattern that triggered the
  Trojan verdict is gone. The phone stays on 0.7.5.
- **Releases**: bump, build the installer and the APK, then publish the GitHub release with the
  updater feed. The feed asset must be named exactly `latest.json`; the app reads
  `releases/latest/download/latest.json`. Ship both platforms at the same version when both are
  being bumped; 0.7.6 and 0.7.7 are Windows-only and carry no APK, so the phone stays 0.7.5.
  The feed also
  carries a `build` stamp (short git hash, written by the publish scripts) so a re-release under
  the same version number still reaches installed apps; commit the bump before creating the
  release (the tag follows the remote default branch). Set `QC_BUILD` to the same short hash for
  the Windows build; `build.rs` accepts it first and then searches PATH and Git for Windows for
  `git`. Confirm the stamp landed: the short hash must appear in the built `release/QuotaVPN.exe`
  (the setup exe is compressed), and a build that reports `dev` must not be published. A stale
  stamp makes every install re-offer the same release.
- **Secrets** (keystore, updater key and passwords, the server private key in
  `%APPDATA%/quotacards/config.json`) never enter the repo and never get printed.
- **Commit author for this repository is `YousefMohiey`.** Do not add agent or assistant
  attribution to commits, code comments, or docs.

## Verifying UI work

Run the built UI with `npm run preview` (port 4173) and drive it over CDP. Two traps:
the harness throttles timers in pages it considers background, so enable
`Emulation.setFocusEmulationEnabled` before timing anything, and the animation clock can be
frozen, so measure geometry numerically rather than trusting a screenshot.

The desktop app itself can be driven through the `tauri` MCP server (skill `tauri-mcp`).
`app_launch` cannot open a WebView2 port on this app: it runs elevated, and WebView2 150+
ignores the env-var arguments that `tauri-driver` uses. Build the MCP binary with
`powershell -ExecutionPolicy Bypass -File tools/build-mcp.ps1`; it writes
`desktop/src-tauri/target/release/QuotaVPN-mcp.exe` with `--remote-debugging-port=9222`
and leaves the normal binary untouched. Launch that copy, then `tauri_app_attach` with
`debugPort: 9222`. Never ship the MCP copy.

## The LAN stack

One device at a time is carried by `src/lan_relay.rs`, inside the window process (the manifest
already requires an administrator token). It opens Npcap non-promiscuous on the wired adapter,
asks the segment who holds the device's address, then tells the device this PC is the gateway and
tells the router this PC is the device. Frames are re-addressed at layer 2 and sent back out, so
the PC's IP stack, routes, firewall and VPN never see them. There is no IP forwarding to enable
and no WinDivert pipeline. The capture opens before anything is claimed, a frame must actually be
sent before the session is returned, the device must answer its probe first, and every exit
including a panic sends the true mappings back. A killed process is restored from
`lan_journal.txt` at the next start.

Before the first claim, the PC's own neighbour entry for the router is made Permanent with the
router's real hardware address and recorded in `lan_pin.txt`. That entry is what keeps an ARP
reply from pointing the PC at itself and taking its own connection down; release removes it, a
watchdog re-pins it, and a session refuses to start if Windows will not pin it. `lan::tidy_roster`
runs before the page paints: it forces the router and this PC rows to their real addresses, drops
any other row wearing either address, and dedupes the rest. The page key is `ip|mac|self`, so two
rows can never collide into duplicate React children.

Npcap is the only packet driver the control path needs. The free installer has no silent mode, so
the app runs its wizard. The relay opens non-promiscuous on purpose: promiscuous mode is the
setting Npcap's own guide says to turn off when a wireless adapter misbehaves. Discovery and
naming never need the driver: the Network page reads `arp -a` and, when signed in, the router's
client table; the page's explicit Refresh starts the 254-address sweep in the background, and it
never runs automatically or blocks the list (`--lan-probe` is the headless version). The DHCP and
mDNS listeners still supply names.

The router remains the optional second path, for names now and for upload control later.
`router_huawei.rs` logs in for the session only, never stores the password, and dumps the QoS and
MAC-filter pages. Names stay hidden until that login.

**The upload half works when the device accepts the claim.** The relay sends three forms of the
gateway claim to the device: a targeted reply, a gratuitous reply, and a gratuitous request. Some
stacks ignore the first and take one of the others; the 2514 does. A device that ignores all three
keeps its uploads on the direct path; `Network.tsx` detects `up_bytes == 0` and disables the
upload field with an explanation. Do not claim upload caps on such a device; the router's QoS is
the only enforcement point.

**No scheduled tasks, ever.** `Behavior:Win32/Persistence.A!ml` named
`C:\Windows\System32\Tasks\QuotaVPN Network ...` and quarantined the app twice, once from the
installer and once from the app. Registering a task whose action launches the executable is the
detected behaviour regardless of the token used. The engine is a detached child of the app, which
already holds an administrator token. `install_lan_task` and `install_helper_task` are cleanup
functions that delete tasks left by older versions, and `task_installed` / `lan_task_installed`
answer true because there is nothing to install. The release job fails if the binary contains
`<Task version=` or `schtasks /Create`.

## Current state

**Exp.7 desktop (27 November 2026).** Spaces starts the bundled QuotaSpace engine for the game LAN
(`desktop/src-tauri/src/openrad.rs`, `openrad/QuotaSpace.exe`, `modulus.bin`). One press creates the
`QuotaSpace` TAP adapter, clears a stale `26.x` address, configures the self-hosted server, starts the
service and joins the selected space's private network. The bundled engine was patched to fall back
to public STUN for its NAT mapping when the server has no UES hosts, so a direct UDP path is used
when both NATs allow it. A Windows PC and a VPS peer reached `DirectUdp` at about 45 ms; the card
shows only connected peers with `Direct` or `Relayed` and RTT. Spaces is a row of QuotaSpace space
chips, the selected space's card, its invite and Remove. There is no automatic baseline and
nothing connects on its own: the page starts empty, the user creates the first space, and Connect
starts the selected one. The old layer-3 spaces and the coordinator are gone. Each space is its own
OpenRad private network and the engine joins only the selected one, so peers and broadcasts never
mix between spaces. The old public `QuotaVPN` network has been deleted from the server and the unit
no longer passes `--public "QuotaVPN"`; existing peers move by pasting the new invite. The
self-hosted server is patched to keep a private network after its last member leaves and to promote
the oldest remaining member when the admin switches away; see `notes/OPENRAD-SERVER-PATCH.md`. The
in-house layer-2 switch below stays in the tree but is not the shipping LAN path. The window also
moved to Manrope with a user font picker, Geist Mono for data, flat surfaces, seven full palettes
(Serein, Eclipse, Slate, Nightfall, Ember, Verdant, Afterglow), Phosphor icons at one weight, and
the full approved dark surface set. The Windows app and the bundled
engine are signed with the local `CN=YousefMohiey` certificate, so UAC and the firewall prompt show
that publisher once the certificate is trusted on the PC.

**Spaces layer 2 (desktop, superseded).** A space can carry Ethernet instead of IP. The adapter is
TAP-Windows6 9.27.0, bundled in `desktop/src-tauri/tap` and installed by the NSIS hook; 9.27.0 is
the floor because 9.26 and earlier carry CVE-2024-1305. It is GPLv2, so the installer ships
`GPL-2.0.txt` and the driver source tarball. `desktop/src-tauri/src/tap.rs` opens the recorded
adapter and configures MAC, MTU, address and profile; `src/spaces_switch.rs` learns MACs, unicasts,
floods broadcast and multicast, drops spoofed, duplicated and link-local frames, and rate limits
each peer; `src/spaces_direct.rs` opens one Noise path per member and runs the switch. The space
record carries `mode` (`l3` or `l2`) and the coordinator stores it, returns each member's MAC and
accepts `POST /v1/spaces/{id}/mode`. Layer 3 is still the default, the phone is still 0.7.5, and
`notes/SPACES-L2.md` holds the audit, the plan and the proofs.

**The latest desktop stable release is v0.7.7 (Windows). The phone stays on v0.7.5.** This tree
carries the 0.7.0
credential migration (`notes/HANDOFF-2026-11-22.md`): the desktop imports a server-issued `qv1:`
secret into a DPAPI-sealed per-card store (`qc1:` is still accepted), talks to the card API over
HTTPS, and no longer compiles the SSH control plane. The phone is 0.7.5 too; its
`server.rs`/`ssh.rs` path is still behind `legacy-ssh`. The 0.7.7 setup
`QuotaVPN_0.7.7_x64-setup.exe` adds the included card provisioned on first launch, the Cards
panel with Add card and active selection, and the tabbed single-rail Settings layout. The phone
stable release carries the 0.7.5 APK `QuotaVPN-mobile-signed.apk` (the name the phone updater
looks for). The standalone `QuotaVPN.exe` is not uploaded as a release asset.

**0.7.7 included card and Settings tabs (15 December 2026).** A clean PC gets a ready card
automatically on first launch through the card server's `/v1/provision` endpoint: the server
creates a unique card per install (idempotent by SHA-256 device hash), adds it to Xray and returns
the management secret over HTTPS; no card secret is compiled into the app. Settings keeps the one
main rail and uses a horizontal tab row (Appearance, App, Cards, Connection, Updates, Links) with
one panel below; rows wrap and grow with the interface scale. The Cards panel lists every card
with an active selection, Add card, Replace / Repair and Remove. The `engine-awg-1141` release
asset was rebuilt from `hoaxisr/amnezia-box` `1.14.1-awgm.17` with the extra
`with_awg` build tag; `ENGINE_SHA256` is
`42b57bdbab94b5b97f4ac1268617556cb98d394d705589d7ad7abaf24098da8f`. See
`notes/RELEASE-0.7.7.md`.

**0.7.7 card setup and tunnel fix (15 December 2026).** A fresh install now has an Add card
button on Home that accepts the `qv1:` line; Settings > Card shows whether the current Windows
user has the management credential and offers Repair / Replace. Settings > Links shows GitHub
(github.com/YousefMohiey) and the Quota website (quotavpn.app); a successful card save returns to
Home. The connect path waits ten seconds for TUN routes and retries an alive engine whose adapter
failed; Voice polls fifteen seconds after a slow start. VLESS dials the resolved server IPv4
address instead of the hostname, the same as Hysteria2 and WireGuard. The old "not provisioned for
management" sentence no longer covers a missing or unreadable credential. See
`notes/RELEASE-0.7.7.md`.

**0.7.6 stable, rebuilt (30 November 2026).** The first 0.7.6 stable was withdrawn the same day:
Defender flagged `Trojan:Win32/Bearfoos.A!ml` because the NSIS package carried the TAP-Windows6
kernel driver. The rebuilt 0.7.6 removes the driver from the installer; on the first Spaces
connect the app downloads the hash-pinned package from the `tap-windows6-9.27.0` release, verifies
the zip hash and the Microsoft attestation signatures, then installs the adapter. The new setup
was scanned clean by Defender. The certificate is still self-signed, so SmartScreen may warn; the
Trojan deletion pattern is gone. The phone stays on 0.7.5.

**Exp.12 appearance (28 November 2026).** The palette set is now Quota plus the most-used editor
themes: Catppuccin, Tokyo Night, Nord, Dracula, Gruvbox, Rosé Pine and One Dark. Quota is the
default and keeps the approved flat dark steps; each editor palette uses its official colours
mapped onto the same surface steps. Appearance is Settings only: a row of palette orbs, a primary
colour picker and an interface font picker. The rail swatches are gone, and the old preview
cards are replaced by the orbs. The interface font defaults to Inter; Geist, Manrope, IBM Plex
Sans, Archivo and JetBrains Mono are bundled alongside it, and the installed Windows faces remain.
The in-app icon is the shipping PNG, unchanged: a canvas pass recolours only the royal-blue tail
to the active accent. The Windows icon and tray asset stay static. Button labels follow the
accent, so pale presets use black text and the deep Quota blue keeps white. Theme values migrate
(`serein`/`obsidian` to Quota, `eclipse` to Tokyo Night, `slate` to Nord, `nightfall`/`violet` to
Dracula, `ember` to Gruvbox, `verdant`/`mint` to Catppuccin, `afterglow` to Rosé Pine).

**Exp.13 spaces and scale (28 November 2026).** Appearance now has an Interface scale row
(90/100/110/125/150). It applies through the WebView zoom, so fixed sizes scale too, and it is saved
under `qc-scale`. Spaces leave gracefully on Disconnect and before a switch, so the patched server
promotes a remaining member and keeps the network. A switch uses `openrad_switch`; create and join
leave the current space first. Creating or joining while not connected no longer connects on its
own; the new space waits for Connect. If the selected space disappears, the page stays unselected
instead of jumping to another one. The owner Remove dialog offers Leave space as the primary action
and Delete space as the explicit destructive one. A Disconnect now shows `left` in the server log
and the network survives with zero members.

**Exp.14 console polish (28 November 2026).** Gamerz and Streamerz are one joined switch now: the
selected pill slides between the two with a softer spring and a small icon pop, and the clicked
preset shows an inline spinner instead of a wait cursor. The Home Server and App Routing cells are
whole-card buttons; the custom-domain input keeps its own card while open. The Speed dial is a slim
270-degree track with one lit arc, a reading dot, five labels and the live number in the centre; the
needle and the nine crowded labels are gone. The measuring strip is a full-width bar with a round
stop button at the far right and a thin progress line. The whole Speed server card opens the picker,
while the refresh icon stays separate; no refresh control changes the mouse cursor.

**Exp.15 car cluster (28 November 2026).** The Home Connection Type now fills its cell, so
Standard, Hysteria2 and WireGuard are all visible. The Gamerz/Streamerz switch uses a slower,
softer spring and a gentler icon pop. The Speed dial is a car cluster again: a dark face, a fine
outer tick ring, a lit arc, a tapered needle, five labels and a small digital capsule under the
hub. The exp.14 slim ring is gone; the full-width stop bar and round Stop button stay.

**Exp.16 Speedtest dial (28 November 2026).** The Speed dial now copies Speedtest by Ookla: a
270-degree 23px arc, the nine labels from 0 to 1000, a translucent tapered needle and a small hub.
Passed labels brighten, the arc uses the theme accent in a gradient, and the idle state is the thin
theme-gradient ring around GO. Live numbers stay in the reading rail; the measuring bar and Stop
button remain. The Gamerz/Streamerz pill uses a 0.5 second ease-out tween instead of a spring.

**Exp.17 Speed deck (28 November 2026).** The Speedtest copy is replaced by an original deck in
`SpeedDeck.tsx`: the live number in the display face, three phase chips, a segmented log-scale bar
from 0 to 1000 with a peak tick, and a smooth theme-accent trace that keeps the download shape
after the run. Phases fade in, the bar sweeps with a short per-segment delay, and a completed run
shows one ping/down/up summary line. Stop returns to Ready with a `Stopped` note. The WireGuard
hint is shorter and its tooltip is 280px wide, start-aligned and one or two lines. Space addresses
are copyable from the header and each peer row. Theme orbs sit on a light plate so the dark
palette quadrants stay visible on the black background.

**Exp.18 car dial restored and space copy (28 November 2026).** The exp.17 deck is removed and
the exp.15 car cluster returns as the Speed instrument: dark face, tick ring, lit arc, tapered
needle, five labels and the capsule under the hub. The measuring strip keeps its Stop button and
now names the running phase; the provider-cli path also updates the hint per phase. A space
address is a button on the whole line, so clicking the address copies it, not just the icon; hover
uses the same surface lift as the rest of the app and the copied state turns green with a popping
check. The Remove space dialog is `sm:max-w-[480px]` with a divider and one action row: Delete
space at the start, Cancel and Leave space grouped at the end. The exp.17 WireGuard hint, tooltip
and theme orb plate stay.

**Exp.19 scale pass (28 November 2026).** The 125% and 150% layouts now fit. The home dial follows
the window height, the preset and address bands tighten at short heights, and the connection band
uses wider transport and address cells with smaller values on a narrow viewport. Standard,
Hysteria2 and WireGuard all stay readable at 150%. The speed page keeps a 220px car cluster at
short heights, compacts its reading cards, and hides the speed facts detail lines so the band is
not cut off. The hint bubble lost its fixed minimum width, which removes the empty space beside
"Fastest for gaming", and the caption is `Connection` / `الاتصال`. The car cluster design itself is
unchanged; only its idle track and labels are brighter.

**Exp.20 0.7.5 speed dial (28 November 2026).** The speed instrument is the 0.7.5 dial again:
270 degree ring, the nine stops from 0 to 1000, a translucent needle and the reading in the bottom
opening. The arc uses the theme accent, the track and labels stay faint at rest, and GO is half the
face instead of the 216px disc, so it no longer covers the scale. The round Stop in the measuring
strip stays as the updated stop control. The exp.19 scale pass and the space fixes are unchanged.

**Exp.21 GO gate (29 November 2026).** The Speed dial is hidden while idle; the page shows only
the GO disc. The ring, labels and needle fade in when a run starts, so no meter sits behind the
button before it is pressed. The GO disc is a flat surface with no backdrop blur, and the animated
arc and needle drop shadows are removed. Measured in the app: about 260fps reported by
requestAnimationFrame, 3.85ms average frame time, no long tasks, on a 165Hz display. The exp.20
speed values and all space behavior are unchanged.

**Exp.22 speed rail (29 November 2026).** GO is 62% of the dial, between the exp.21 half face and
the old 0.7.5 disc. The idle dial shows its faint track and labels again, with one slow halo
leaving the GO disc; a run still brings the frame up, flashes the labels and swings the needle.
The measuring card is replaced by a borderless rail: phase icon, MEASURING / DOWN, the hint, and a
compact Stop pill with a square and the word Stop. The pill's bottom line drains across the 9
second phase, and the old pulsing icon ring and two pixel sweep are gone. The phase hints are
shortened to fit the rail at 150%. The 0.7.5 dial geometry, the exp.19 scale fixes and the space
behavior are unchanged.

**Exp.23 meter hidden at rest (29 November 2026).** The speed meter sits behind GO at rest: the
track, the nine stops and the needle are fully hidden at idle and after a run, and the slow halo
is the only idle motion. Pressing GO brings the meter up; a finished run hides it again. The 62%
GO, the borderless rail, the red Stop pill and the 0.7.5 dial geometry stay.

**Exp.24 one copy control and preset fade (29 November 2026).** Every copy point now uses
`CopyValue`: the home IP, speed host and IP, space IPs, the space invite, Network addresses and
names, and the Valorant facts. The value is the target, hover lifts the same surface, and the
copied state is the same green value plus popping check. The invite is copied by clicking the
whole block. Network keeps the glyph only where the row opens a device, with the same feedback.
The preset switch no longer slides or pops: the selected card fades its own background in 200ms.
The patched OpenRad server promotes the oldest remaining member when the owner leaves and keeps
the network, so the owner disconnecting does not drop the other members; only Delete space does.

**Exp.25 neutral copy and a still Network (29 November 2026).** The copied state is neutral grey
now: the value keeps its normal colour and the glyph becomes a grey check, with no tinted box. The
Network IP, MAC and name use the same whole-value control; the icon-only copies are gone. The
preset switch changes in one step, with no fade or slide. The Network roster merges the quick
neighbour read (self row and router names survive the 20 second snapshot), stays in IP order, and
only polls the two second status while a device is carried. The 20 second roster refresh pauses
during a session. All-device live rates are not possible from this PC on a switched LAN: the
router or a mirrored port has to provide them. The selected device's rates remain live.

0.7.4 restored the phone UI that shipped before the rejected 0.7.3 rebuild. 0.7.5 is the motion
and interaction pass on that same layout: a sliding active pill in the bottom bar, a short page
crossfade, the desktop's `#13161a` disc with a single waiting arc while connecting, brand blue for
the connecting state, the desktop primary foreground on the Start test button, press feedback
across lists and pickers, a selected-check pop, and a real measuring state on Speed (tinted button,
moving line, Stop). The automatic server probe on launch is silent; a connection the user starts
says Connecting instead of Working. 0.7.4 remains published; 0.7.3 was removed. 0.7.5 carries the
white-window fix from 0.7.3 and the Npcap fix from 0.7.2; 0.7.1 and 0.7.0 remain published. The
Network page ships in the Windows build, carried by the layer-2 relay.

`notes/HANDOFF-2026-11-16.md` is the change log from 0.6.5 to 0.6.17. The Windows installer is
built locally on this PC and signed with the updater key at `C:/Tools/qc-updater.key`;
`latest.json` is composed by hand from the installer, `.sig` and the locally built
`QuotaVPN.exe` (the exe is used for the build stamp, not shipped as a release asset). The
`signed-release` workflow is a manual fallback only; tags do not start it. Its 0.7.1 attempt failed
on a transient NSIS download. The feed is served from
`raw.githubusercontent.com/.../master/latest.json`, committed to the branch on every release,
because that URL answers 200 with no redirect; the release asset is the second endpoint. There is
no code signing and there is no signing provider wired up: every installer is unsigned, which is
why SmartScreen warns and heuristic engines sometimes quarantine it. The broken 0.6.6 to 0.6.8
releases were removed from the Releases page on 24 November 2026, leaving 0.7.0 and later; their
tags remain, so do not rebuild from them. `notes/defender.md` has the whole sequence and the
false-positive report.

What the shipping builds are: Windows is the React app in `desktop/ui-next`; the phone still runs
the vanilla UI in `android/tauri-app/ui`. The desktop keeps all three transports when a card has
cached Hysteria2/WireGuard values; a newly imported card is VLESS only until the API can provision
the other two. `notes/STATUS.md` has the Sept 2026 detail and `notes/linux.md` covers the Linux port.

`cargo test` is green (121 passed) on this tree. The Windows app builds for the MSVC host target;
the GNU target currently fails in `embed-resource`, not in the Rust code. The card API hostname is
`quotavpn.duckdns.org` and resolves to `80.225.89.162`. TCP 443 and TCP 8444 both answer, the
`qvreg` API certificate for the new name is deployed, and the real card reports active.

## Agent skills and MCPs

Load `quota-vpn`, `rust-windows-app`, `tauri-mcp`, `craft-ui-style`,
`reference-ui-replication` and `delivery-verification` before UI or build work.
The project `opencode.json` registers the `tauri` MCP for driving the built app;
use it for screenshots, DOM snapshots and console checks.
