# QuotaVPN 0.7.6

> **Rebuilt on 30 November 2026.** The first 0.7.6 installer carried the
> TAP-Windows6 kernel driver inside the NSIS package and Defender flagged it as
> `Trojan:Win32/Bearfoos.A!ml`. That release was withdrawn. This build removes
> the driver from the installer: on the first Spaces connect the app downloads
> the hash-pinned package from the `tap-windows6-9.27.0` release, verifies the
> zip hash and the Microsoft attestation signatures, then installs the adapter.
> The new setup was scanned clean by Defender. The app is still signed with the
> local self-signed certificate, so SmartScreen may warn; the Trojan deletion
> pattern is gone.

Windows stable release. The phone remains on 0.7.5 until its own credential
migration lands; this release does not publish a new APK.

## Cards and credentials

- The desktop imports a server-issued `qv1:` secret into a DPAPI-sealed,
  per-card store. `qc1:` secrets are still accepted on import.
- Card checks and traffic go through the HTTPS card API. The desktop no longer
  compiles the SSH control plane.
- Existing cards carry over; nothing needs to be re-entered.

## Spaces

- QuotaSpace spaces with create, join, switch and leave. The bundled engine
  starts the private network for the selected space and leaves it cleanly on
  Disconnect or before a switch.
- The space header and every peer row copy their address with the shared copy
  control. The invite block copies with one click.
- The owner dialog puts Leave space first and keeps Delete space as the
  explicit destructive action. The patched server keeps the network after the
  last member leaves and promotes the oldest remaining member when the owner
  leaves, so the owner disconnecting does not drop everyone else.

## Interface

- Eight full palettes: Quota, Catppuccin, Tokyo Night, Nord, Dracula, Gruvbox,
  Rosé Pine and One Dark. Quota remains the flat dark default.
- Interface font picker with Inter as the default, Geist, Manrope, IBM Plex
  Sans, Archivo, JetBrains Mono and the installed Windows faces.
- Interface scale from 90% to 150%. The 125% and 150% layouts keep the dial,
  connection types, address band and speed page readable.
- Formal Arabic with RTL text direction only. No layout mirroring.
- The Connection Type card fills its cell, the Gamerz/Streamerz switch changes
  in one step, and whole-card targets stay.

## Speed

- The 0.7.5 dial is back: 270 degree ring, nine stops, translucent needle and
  the reading in the bottom opening. The arc uses the active theme accent.
- GO is hidden at rest behind a large button and a slow halo. Pressing GO
  brings the meter up; a finished run hides it again.
- The measuring card is a compact borderless rail with a red Stop pill. The
  pill's bottom line drains across the phase.

## Network

- The roster keeps its self row and router names, stays in IP order, and no
  longer refreshes under the pointer. The two second status poll only runs
  while a device is carried.
- IP, MAC and device names use the same whole-value copy control as every
  other copy point. The copied state is a neutral grey check, not a green box.
- A device can be carried, rate limited and blocked one at a time through the
  Npcap relay. All-device live rates are not part of this release: a switched
  LAN only lets this PC see its own traffic and the device it carries.

## Updating

The stable channel reads `releases/latest/download/latest.json`. Installed
0.7.5 and later builds can check for updates from Settings. The installer is
signed with the local YousefMohiey certificate and the updater key.

## Phone

The phone stays at 0.7.5. Its credential migration is not in this release, and
no untested APK is being published under 0.7.6.
