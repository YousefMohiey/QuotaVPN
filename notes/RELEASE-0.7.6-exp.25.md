# QuotaVPN 0.7.6-exp.25

Windows experimental build. The phone stays at 0.7.5.

## Copy feedback is neutral

- The copied state is no longer green. The value stays in the normal text
  colour and the glyph becomes a grey check for a moment. There is no tinted
  box around it, so the copied chip cannot sit wrong against any surface.
- Network now uses the same whole-value control as everywhere else. The IP,
  MAC and device name are the targets, with the same grey check. The separate
  icon-only copy buttons are gone.
- The invite remains one clickable block, with the grey check at the end.

## Preset switch

- The selected preset changes instantly. The 200ms fade is gone, and so is the
  old sliding pill. The card takes its background in one step.

## Network roster

- The roster is merged with the quick neighbour read, so the self row and the
  names from the router no longer disappear when the 20 second snapshot
  arrives.
- Rows stay in IP order. A device going online no longer reorders the table
  under the pointer.
- The two second status poll only runs while a device is being carried. The
  20 second roster refresh pauses during that session. An idle Network page
  now stays still.
- The limit fields keep their guard, so a poll cannot overwrite a value while
  it is being typed.

## All-device traffic

- Not in this build. This PC only sees its own traffic and the one device the
  relay carries on a switched LAN. Live download and upload for every device
  at once needs either the router's per-client stats or a mirrored port; the
  router table in the reference picture is fed by the router, not by a PC on
  the segment.
- The roster still lists every discovered device and the selected device's
  rates are live. A router stats integration can be added once the router
  exposes per-client counters.

## Unchanged

The exp.24 Speed dial, the space copy and the exp.19 scale fixes are unchanged.
