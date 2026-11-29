# QuotaVPN 0.7.6-exp.24

Windows experimental build. The phone stays at 0.7.5.

## One copy control

- Every copy point now uses the same control: the home IP, the speed host and
  IP, the space IPs, the space invite, the Network addresses and names, and
  the Valorant facts.
- The value itself is the target. Hovering lifts the line with the same quiet
  surface, and a click turns the value and the glyph green, with a popping
  check for a moment.
- The space invite is now the copy target as a whole block. The extra icon in
  the header is gone.
- The Network list keeps the glyph only where the row itself opens a device,
  but that glyph uses the same hover, green state and check as every other
  copy point.

## Preset switch

- The sliding pill and the icon pop are gone. The selected preset now fades
  its own background into place in 200ms, with no movement between the two
  cards.
- The loading spinner still appears on the clicked preset while it switches.

## Space owner check

- Checked the patched OpenRad server source and `notes/OPENRAD-SERVER-PATCH.md`.
  When the owner leaves a space with other members, the server promotes the
  oldest remaining member to admin and keeps the network. Disconnecting the
  owner does not disconnect the other members.
- The only action that removes the network for everyone is Delete space.

## Unchanged

The exp.23 Speed dial behavior, the scale fixes and the space join and leave
flow are unchanged.
