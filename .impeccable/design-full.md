---
name: QuotaVPN
description: A personal VPN for Windows and Android that bills traffic to the data package you pick.
colors:
  background: "#000000"
  panel: "#181818"
  field: "#1f1f1f"
  selected: "#272727"
  text: "#fafafa"
  text-muted: "#b3b3b3"
  text-faint: "#8a8a8a"
  accent: "#1a72e8"
  success: "#4cc38a"
  warning: "#e0a458"
  danger: "#e06c75"
typography:
  display:
    fontFamily: "Inter, Segoe UI, system-ui, sans-serif"
    fontSize: "30px"
    fontWeight: 600
    lineHeight: 1.1
  heading:
    fontFamily: "Inter, Segoe UI, system-ui, sans-serif"
    fontSize: "20px"
    fontWeight: 600
    lineHeight: 1.3
  body:
    fontFamily: "Inter, Segoe UI, system-ui, sans-serif"
    fontSize: "14px"
    fontWeight: 400
    lineHeight: 1.5
  label:
    fontFamily: "Geist Mono, ui-monospace, monospace"
    fontSize: "12px"
    fontWeight: 500
    lineHeight: 1.4
rounded:
  chip: "8px"
  control: "10px"
  tile: "12px"
  card: "16px"
  pill: "999px"
spacing:
  sm: "8px"
  md: "16px"
  lg: "24px"
  xl: "32px"
components:
  button-primary:
    backgroundColor: "{colors.accent}"
    textColor: "#ffffff"
    rounded: "{rounded.control}"
    height: "36px"
  panel-card:
    backgroundColor: "{colors.panel}"
    textColor: "{colors.text}"
    rounded: "{rounded.card}"
  field:
    backgroundColor: "{colors.field}"
    textColor: "{colors.text}"
    rounded: "{rounded.control}"
  chip:
    backgroundColor: "{colors.selected}"
    textColor: "{colors.text}"
    rounded: "{rounded.chip}"
---

# QuotaVPN design foundation

## Overview

Flat dark surfaces, one accent that only does a job, and phosphor icons at one
weight. The interface stays quiet; colour signals state. Tokens live in
`desktop/ui-next/src/index.css`, themes in `desktop/ui-next/src/state/theme.tsx`,
and icons are mapped in `desktop/ui-next/src/components/icons.tsx`.

## Colors

Surfaces use the approved steps only: `#000000` window, `#181818` panel,
`#1f1f1f` field, `#272727` selected, `#313131` elevated. Text is `#fafafa`,
`#b3b3b3` and `#8a8a8a`; hairlines are white at 9% and 15%. The default accent
is `#1a72e8` with white text. Semantic green `#4cc38a`, amber `#e0a458` and red
`#e06c75` never change with the palette. The eight full palettes (Quota,
Catppuccin, Tokyo Night, Nord, Dracula, Gruvbox, Rose Pine, One Dark) change
surfaces, text and accent together. No background gradients.

## Typography

Inter is the default UI face; Manrope, Geist, IBM Plex Sans, Archivo, JetBrains
Mono and installed Windows faces are selectable. Geist Mono carries addresses,
latency, codes and tabular data. No italics and no weight above semibold.

## Shapes and motion

Radius scale: chips 8, controls 10, tiles 12, cards 16, dialogs 20, pills full.
Base curve is `cubic-bezier(0.22, 1, 0.36, 1)`. Animate transform and opacity;
layout and position settle at 500ms, colour and opacity at 300ms. Reduced motion
gets a plain fade.

## Components

Buttons are accent fill or a translucent hairline fill, pressed with `scale(.97)`.
Cards are flat `#181818` panels with one full hairline and radius 16. Chips and
state badges pair colour with a word. Dialogs are `#181818` with one hairline.
Theme values are written to `data-theme` and `qc-theme`.

## Do's and Don'ts

- Do use the approved surface steps and semantic state colours.
- Do keep Phosphor at regular weight; the custom Valorant and WE marks are brand
  marks, not a second icon set.
- Do keep layout unmirrored in Arabic; only text direction changes.
- Do not add background gradients, coloured ambient orbs, or a second UI library.
- Do not show the desktop dial without its state or use colour as the only status.
