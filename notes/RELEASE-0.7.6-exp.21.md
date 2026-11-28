# QuotaVPN 0.7.6-exp.21

Experimental. Stable stays at 0.7.5.

## GO is alone at idle

The Speed dial no longer sits faintly behind the GO button. At idle the page
shows the GO disc on the card, nothing else. The ring, the nine labels and the
needle fade in when a run starts and leave again when the run ends.

## Performance

The GO disc is a flat surface now: no backdrop blur, no saturation filter. The
lit arc and the needle no longer carry animated drop shadows. The dial is still
drawn with transforms and a stroke offset, so it stays on the compositor.

Measured in the running Windows app through CDP:

- about 260fps reported by requestAnimationFrame
- 3.85ms average frame time, 4.1ms worst
- zero long tasks during idle and during a run
- the test display runs at 165Hz, so visible motion is capped there

The app is not frame bound. The remaining startup cost is the single JavaScript
bundle; screen level code splitting is the next optimization if it is needed.

## Unchanged

The exp.20 speed values, the measuring strip and Stop button, the space
switching, the private networks, the appearance settings and the direct LAN
path are unchanged.

## Build

- Build stamp: `6035adc`
- Installer SHA-256: `3568144B7A9F0C84FE413F9E13B7688A82D37F48A84FE5E04A8C533037A40563`
