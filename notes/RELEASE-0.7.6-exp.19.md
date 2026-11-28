# QuotaVPN 0.7.6-exp.19

Windows experimental build. The phone stays at 0.7.5.

## Scale fixes

- At 125% and 150% the dashboard keeps its shape instead of clipping. The home
  dial follows the window height, the preset and address bands tighten, and the
  connection band gets a wider transport cell.
- Standard, Hysteria2 and WireGuard stay readable at 150%. The server, routing
  and connection values use a slightly smaller face on a narrow window, and the
  transport segments lose their extra side padding.
- The speed page fits at 150%: the car cluster rests at 220px so its labels stay
  readable, the reading cards tighten, and the facts band keeps the server,
  host and connection on one row. Its detail lines fold away when the window is
  short, so the page no longer cuts the last band in half.
- The gauge track is brighter at rest and its labels are more legible. The car
  cluster itself is unchanged.

## Hints

- The hint bubble now fits its text. The old fixed minimum width was the empty
  space beside "Fastest for gaming".
- The connection caption is "Connection" / "الاتصال" so it fits the speed band.

## Everything from exp.18

The restored car cluster, the whole-line space address copy, the Remove space
dialog, the WireGuard hint and the theme orb plate are unchanged.
