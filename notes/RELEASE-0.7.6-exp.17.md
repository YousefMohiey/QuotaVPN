# QuotaVPN 0.7.6-exp.17

Windows experimental build. The phone stays at 0.7.5.

## Speed deck

- The Speedtest copy is gone: no arc, no needle, no GO ring. Speed now opens a
  deck of its own.
- The deck leads with the live number in a large display face, the three phases
  as small chips, and one line that says what the current phase is doing.
- A segmented log-scale bar follows the reading from 0 to 1000 Mbps, lighting
  in sequence and keeping a tick at the run peak. The sparkline under it is a
  smooth theme-accent trace with a soft wash, and it moves with every sample.
- Ping, download and upload each fade their readout in when the phase starts.
  The active chip carries a pulse, the bar sweeps, and the trace grows.
- A finished run keeps the download trace and shows a single summary line
  (ping, down, up). Stop returns to Ready with an empty deck and a note that
  the test was stopped.

## Hints and spaces

- The WireGuard hint is shorter, and the tooltip is wider and left-aligned, so
  it reads as one or two lines instead of a narrow stack.
- Every space address is copyable in place, both in the space header and on
  each peer row, with a check when the address is on the clipboard.
- Theme orbs sit on a light plate, so the dark quadrants of the editor
  palettes stay visible against the black background.

## Everything from exp.16

The Gamerz/Streamerz 0.5 second tween, the full-width Connection Type card,
whole-card targets, normal refresh cursors and the space fixes are unchanged.
