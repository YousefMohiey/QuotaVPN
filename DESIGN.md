---
name: QuotaVPN
description: Personal VPN billing traffic to the picked data package.
colors: {background: "#000000", panel: "#181818", field: "#1f1f1f", selected: "#272727", text: "#fafafa", text-muted: "#b3b3b3", text-faint: "#8a8a8a", accent: "#1a72e8", success: "#4cc38a", warning: "#e0a458", danger: "#e06c75"}
typography:
  display: {fontFamily: "Inter, Segoe UI, sans-serif", fontSize: "30px", fontWeight: 600, lineHeight: 1.1}
  body: {fontFamily: "Inter, Segoe UI, sans-serif", fontSize: "14px", fontWeight: 400, lineHeight: 1.5}
  label: {fontFamily: "Geist Mono, ui-monospace, monospace", fontSize: "12px", fontWeight: 500, lineHeight: 1.4}
rounded: {chip: "8px", control: "10px", card: "16px", pill: "999px"}
components:
  button-primary: {backgroundColor: "{colors.accent}", textColor: "#ffffff", rounded: "{rounded.control}", height: "36px"}
  panel-card: {backgroundColor: "{colors.panel}", textColor: "{colors.text}", rounded: "{rounded.card}"}
---
# QuotaVPN design map
<!-- impeccable:design-map -->
Flat dark surfaces; one action accent; semantic state colours; Phosphor regular icons; Arabic text direction only.
Map: desktop/ui-next/src/index.css
Map: desktop/ui-next/src/state/theme.tsx
Map: desktop/ui-next/src/components/icons.tsx
Full: .impeccable/design-full.md
