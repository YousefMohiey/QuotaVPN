import { useState } from "react"
import { motion, useReducedMotion } from "motion/react"
import { Building2, ChevronDown, ChevronRight, Copy, Gamepad2, Globe, LayoutGrid, Link2, Loader2, MapPin, Tv } from "@/components/icons"
import { useGeo, useServerAddr } from "@/components/Hero"
import { Dial, type DialState } from "@/components/Dial"
import { WeQuotaCard } from "@/components/WeQuotaCard"
import { PickerDialog, type PickerItem } from "@/components/PickerDialog"
import { Segmented } from "@/components/Segmented"
import { Tip } from "@/components/Tip"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { copyText } from "@/lib/clipboard"
import { flagFor } from "@/lib/flags"
import { displayHost } from "@/lib/format"
import { useApp, type PresetKind } from "@/state/app"
import { useI18n } from "@/lib/i18n"
import { CUSTOM_SNI, DEFAULT_SNI, SNIS, labelForSni } from "@/lib/snis"
import { cn } from "@/lib/utils"

// Home, the console: the profiles are a switch on the left, the command bar and
// the six settings cells hold the centre, the WE line takes the right column.
// One action, one reading, no dead space.

/** A reading that fades when its value lands, so async geo does not pop. */
function SwapText({ text, className, dir }: { text: string; className?: string; dir?: "auto" }) {
  const calm = useReducedMotion()
  return (
    <motion.span
      key={text}
      initial={calm ? false : { opacity: 0, y: 2 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: calm ? 0 : 0.16, ease: [0.22, 1, 0.36, 1] }}
      className={className}
      dir={dir}
    >
      {text}
    </motion.span>
  )
}

export function Home({ onOpenApps }: { onOpenApps: () => void }) {
  const { t } = useI18n()
  // motion is a report on state, never a decoration: with reduced motion the
  // values still change, they just arrive instead of travelling
  const calm = useReducedMotion()
  const {
    card,
    preset,
    ensurePresetCard,
    applyDomain,
    transport,
    setTransport,
    appsMode,
    apps,
    connected,
    phase,
    toggle,
    needsSetup,
    setupHelper,
    serverIp,
    status,
    setStatus,
  } = useApp()
  const [settingUp, setSettingUp] = useState(false)

  const state: DialState = phase === "on" ? "on" : phase === "connecting" ? "connecting" : "idle"
  const working = phase === "connecting"
  const settling = phase === "stopping"

  const [domainOpen, setDomainOpen] = useState(false)
  const [customOpen, setCustomOpen] = useState(false)
  const [customVal, setCustomVal] = useState("")
  const [domainBusy, setDomainBusy] = useState(false)
  const [domainErr, setDomainErr] = useState("")

  // The preset is the customer's Gamerz/Streamerz switch. A one-card account
  // uses the same UUID for both; the preset only changes the domain.
  const activeKind: PresetKind = preset
  const currentSni = card?.sni || DEFAULT_SNI[activeKind]
  const domLabel = labelForSni(currentSni)
  const domText = domLabel === currentSni ? currentSni : `${domLabel} · ${currentSni}`
  const domainItems: PickerItem[] = [
    ...SNIS[activeKind].map(([label, domain]) => ({ value: domain, label, sub: domain })),
    { value: CUSTOM_SNI, label: t("customDomainOpt") },
  ]

  const submitCustom = async () => {
    const v = customVal.trim()
    if (!v) return
    setDomainBusy(true)
    const r = await applyDomain(v)
    setDomainBusy(false)
    if (r.ok) {
      setCustomOpen(false)
      setCustomVal("")
      setDomainErr("")
    } else {
      setDomainErr(r.msg || t("weGenericFail"))
    }
  }

  const [creating, setCreating] = useState<PresetKind | null>(null)
  const routing =
    appsMode === "all"
      ? `${t("vpnFor")} ${t("wholeDevice")}`
      : appsMode === "allow"
        ? t("appsOnly")
        : t("appsExcept")
  const routingCount = appsMode !== "all" && apps.length ? ` · ${apps.length}` : ""

  // The readings: where this machine sits and appears from right now.
  const geo = useGeo(connected)
  const serverAddr = useServerAddr(connected, serverIp)
  const ipText = connected ? serverAddr || geo?.ip || "-" : geo?.ip || "-"
  const [copied, setCopied] = useState(false)
  const take = async () => {
    if (!ipText || ipText === "-") return
    if (!(await copyText(ipText))) {
      setStatus(t("copyFailed"))
      return
    }
    setCopied(true)
    window.setTimeout(() => setCopied(false), 1400)
  }

  const cells: Array<{ id: string; label: string; icon?: typeof Globe; body: React.ReactNode; cls: string; chevron?: "down" | "right"; onClick?: () => void }> = [
    { id: "domain", label: t("domainSni"), icon: Globe, cls: "col-span-3 border-e border-b border-line", body: <span className="truncate text-xs text-txt" dir="auto">{domText}</span>, chevron: "down", onClick: () => setDomainOpen(true) },
    { id: "routing", label: t("routing"), icon: LayoutGrid, cls: "col-span-3 border-b border-line", body: <span className="truncate text-xs text-txt" dir="auto">{routing}{routingCount}</span>, chevron: "right", onClick: onOpenApps },
    { id: "transport", label: t("transport"), icon: Link2, cls: "col-span-6 border-b border-line", body: <Segmented id="transport" value={transport} onChange={setTransport} boxed options={[
      { value: "vless", label: t("trStandard"), hint: t("trNoteVless") },
      { value: "hy2", label: "Hysteria2", hint: t("trNoteHy2") },
      { value: "wg", label: t("trWg"), hint: t("trNoteWg") },
    ]} /> },
    { id: "ip", label: t("yourIp"), icon: MapPin, cls: "col-span-2 border-e border-line", body: (
      <Tip text={copied ? t("copied") : t("copy")} align="start">
        <button
          type="button"
          onClick={() => void take()}
          aria-label={`${t("copy")} ${ipText}`}
          className="press group inline-flex min-w-0 items-center gap-2 text-xs tabular-nums transition-colors"
        >
          <span className={cn("truncate", copied ? "text-[var(--green)]" : "text-txt")} dir="auto">
            <SwapText text={copied ? t("copied") : ipText} />
          </span>
          <Copy className="size-3 shrink-0 text-txt2 transition-colors group-hover:text-brand-strong" aria-hidden />
        </button>
      </Tip>
    ) },
    { id: "location", label: t("yourLocation"), icon: MapPin, cls: "col-span-2 border-e border-line", body: <span className="truncate text-xs text-txt" dir="auto"><SwapText text={geo?.place || "-"} /></span> },
    { id: "isp", label: t("ispLbl"), icon: Building2, cls: "col-span-2", body: <span className="truncate text-xs text-txt" dir="auto"><SwapText text={geo?.isp || "-"} /></span> },
  ]

  return (
    <div className="mx-auto flex h-full min-h-0 w-full max-w-[1180px] flex-col gap-3 [@media(max-width:1000px)]:h-auto">
      {/* one field: the control owns the left, the line owns the right, and a
          flat band underneath carries the settings the session runs on */}
      <div className="grid min-h-0 flex-1 grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)] overflow-hidden rounded-[var(--r-card)] border border-line bg-[var(--panel)] shadow-[inset_0_1px_0_var(--line)]">
        <section aria-busy={working || settling} className="flex min-h-0 flex-col items-center justify-center gap-4 px-6 py-6 [@media(max-height:700px)]:gap-2 [@media(max-height:700px)]:py-3">
          <Dial size="min(206px, 30vh)" state={state} onClick={toggle} />
          <div className="flex min-w-0 flex-col items-center gap-1 text-center">
            <span className="flex min-w-0 items-center justify-center gap-2">
              <motion.span
                key={connected ? "on" : working ? "connecting" : "off"}
                initial={calm ? { opacity: 0 } : { opacity: 0, y: 2 }}
                animate={calm ? { opacity: 1 } : { opacity: 1, y: 0 }}
                transition={{ duration: calm ? 0.12 : 0.18, ease: [0.23, 1, 0.32, 1] }}
                className={cn(
                  "truncate font-display text-2xl font-semibold leading-tight tracking-[-0.02em]",
                  connected ? "text-[var(--green)]" : "text-txt",
                )}
              >
                {settling ? t("disconnecting") : phase === "on" ? t("connected") : working ? t("connecting") : t("notConnected")}
              </motion.span>
            </span>
            <span className="max-w-[260px] truncate font-mono text-xs text-txt2" dir="auto">
              {displayHost(card?.sni) || "-"}
            </span>
            {needsSetup ? (
              <span className="mt-1 flex max-w-[300px] flex-col items-center gap-2 text-center">
                <span className="text-xs leading-snug text-txt2">{t("tunnelSetupBody")}</span>
                <Button
                  size="sm"
                  className="h-8 rounded-lg bg-[var(--brand)] px-3 text-xs font-medium text-[var(--on-brand)]"
                  disabled={settingUp}
                  onClick={() => {
                    void (async () => {
                      setSettingUp(true)
                      try {
                        if (await setupHelper()) toggle()
                      } finally {
                        setSettingUp(false)
                      }
                    })()
                  }}
                >
                  {settingUp ? t("tunnelSetupWorking") : t("tunnelSetupBtn")}
                </Button>
                {status ? (
                  <span className="mt-0.5 max-w-[280px] text-xs leading-snug text-[var(--red)]">{status}</span>
                ) : null}
              </span>
            ) : status ? (
              <span className="mt-0.5 line-clamp-2 max-w-[280px] text-xs leading-snug text-txt2" role="status">{status}</span>
            ) : null}
          </div>

          <div
            className="relative grid w-full max-w-[440px] shrink-0 grid-cols-2 gap-1 rounded-2xl border border-line bg-white/[0.03] p-1"
            role="group"
            aria-label={t("setupTitle")}
          >
            {(["Gamerz", "Streamerz"] as const).map((kind: PresetKind) => {
              // The button is a preset, not the active card: show the domain
              // that preset selects. The live domain is in the cell below.
              const sni = DEFAULT_SNI[kind]
              const isActive = preset === kind
              const Icon = kind === "Gamerz" ? Gamepad2 : Tv
              return (
                <button
                  key={kind}
                  type="button"
                  aria-pressed={isActive}
                  disabled={creating !== null}
                  onClick={() => {
                    if (creating) return
                    // Always go through the preset path: with one card this
                    // switches the domain, with two it selects the card.
                    setCreating(kind)
                    void ensurePresetCard(kind).finally(() => setCreating(null))
                  }}
                  className={cn(
                    "press group/preset relative flex min-h-0 min-w-0 items-center gap-3 overflow-hidden rounded-xl px-3 py-2.5 text-start transition-colors duration-300 disabled:cursor-default disabled:opacity-70 [@media(max-height:700px)]:py-1.5",
                    isActive ? "text-txt" : "text-txt2 hover:bg-white/[0.03] hover:text-txt",
                  )}
                >
                  {isActive ? (
                    <motion.span
                      layoutId="profile-ring"
                      aria-hidden
                      className="absolute inset-0 rounded-xl bg-[var(--brand-bg)] shadow-[inset_0_0_0_1px_var(--brand-line)]"
                      transition={calm ? { duration: 0 } : { type: "tween", duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
                    />
                  ) : null}
                  <motion.span
                    className={cn(
                      "relative grid size-8 shrink-0 place-items-center rounded-lg transition-colors duration-300",
                      isActive
                        ? "bg-white/[0.06] text-brand-strong"
                        : "bg-white/[0.04] text-txt3 group-hover/preset:text-brand-strong",
                    )}
                    animate={calm ? undefined : { scale: isActive ? 1.07 : 1 }}
                    transition={{ type: "tween", duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
                  >
                    {creating === kind ? (
                      <Loader2 className="size-4 animate-spin" aria-hidden />
                    ) : (
                      <Icon className="size-4" aria-hidden />
                    )}
                  </motion.span>
                  <span className="relative min-w-0 flex-1">
                    <span className="block truncate text-xs font-medium">{t(kind === "Gamerz" ? "kindGamerz" : "kindStreamerz")}</span>
                    <span className="mt-0.5 block truncate font-mono text-xs text-txt2" dir="auto">{sni}</span>
                  </span>
                </button>
              )
            })}
          </div>

          <div className="grid w-full max-w-[440px] shrink-0 grid-cols-3 overflow-hidden rounded-xl bg-white/[0.03] [@media(max-width:1100px)]:grid-cols-[1.4fr_1.2fr_0.5fr]">
            <span className="flex min-w-0 flex-col items-center gap-0.5 px-2 py-3 [@media(max-height:700px)]:py-1.5">
              <span className="truncate text-xs font-medium uppercase tracking-[0.08em] text-txt2">{t("yourIp")}</span>

             <Tip text={copied ? t("copied") : t("copy")}>
               <button
                 type="button"
                 onClick={() => void take()}
                 aria-label={`${t("copy")} ${ipText}`}
                 className="press group flex min-w-0 items-center gap-2 text-sm tabular-nums transition-colors [@media(max-width:1100px)]:text-xs"
               >
                 <span className={cn("truncate", copied ? "text-[var(--green)]" : "text-txt")} dir="auto">
                   <SwapText text={copied ? t("copied") : ipText} />
                 </span>
                 <Copy className="size-3 shrink-0 text-txt2 transition-colors group-hover:text-brand-strong" aria-hidden />
               </button>
             </Tip>
            </span>
            <span className="flex min-w-0 flex-col items-center gap-0.5 px-2 py-3 [@media(max-height:700px)]:py-1.5">
              <span className="truncate text-xs font-medium uppercase tracking-[0.08em] text-txt2">{t("yourLocation")}</span>
              <span className="flex min-w-0 max-w-full items-center gap-1 text-sm text-txt [@media(max-width:1100px)]:text-xs">
                <span className="shrink-0" aria-hidden>{geo?.place ? flagFor(geo.place) : ""}</span>
                <span className="truncate" dir="auto"><SwapText text={geo?.place || "-"} /></span>
              </span>
            </span>
            <span className="flex min-w-0 flex-col items-center gap-0.5 px-2 py-3 [@media(max-height:700px)]:py-1.5">
              <span className="truncate text-xs font-medium uppercase tracking-[0.08em] text-txt2">{t("ispLbl")}</span>
              <span className="truncate text-sm text-txt [@media(max-width:1100px)]:text-xs" dir="auto"><SwapText text={geo?.isp || "-"} /></span>
            </span>
          </div>
        </section>

        <WeQuotaCard />
      </div>

      <section className="grid shrink-0 grid-cols-[1fr_1fr_1.4fr] overflow-hidden rounded-[var(--r-card)] border border-line bg-[var(--panel)] shadow-[inset_0_1px_0_var(--line)] [@media(max-width:1100px)]:grid-cols-[0.85fr_1.05fr_1.65fr]">
        {cells.slice(0, 3).map((c, i) => {
          const custom = c.id === "domain" && customOpen
          const clickable = !!c.onClick && !custom
          const content = (
            <>
              <span className="flex min-w-0 items-center gap-2 text-xs font-medium uppercase tracking-[0.1em] text-txt2">
                {c.icon ? (
                  <c.icon
                    className={cn(
                      "size-3.5 shrink-0 text-txt3",
                      c.onClick && "transition-colors duration-200 group-hover/cell:text-brand-strong",
                    )}
                    aria-hidden
                  />
                ) : null}
                <span className={cn("truncate [@media(max-width:1100px)]:tracking-[0.06em]", c.onClick && "transition-colors duration-200 group-hover/cell:text-txt")}>
                  {c.label}
                </span>
              </span>
              {custom ? (
                <div className="flex w-full min-w-0 items-center gap-2">
                  <Input
                    autoFocus
                    value={customVal}
                    onChange={(e) => setCustomVal(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") void submitCustom()
                      if (e.key === "Escape") setCustomOpen(false)
                    }}
                    placeholder="example.com"
                    aria-label={t("domainSni")}
                    className="h-8 min-w-0 rounded-lg border-line bg-[var(--surface-2)] px-2 text-xs"
                  />
                  <Button size="sm" className="h-8 shrink-0 rounded-lg px-3 text-xs" disabled={domainBusy || !customVal.trim()} onClick={() => void submitCustom()}>
                    {t("apply")}
                  </Button>
                </div>
              ) : (
                <span className="flex w-full min-w-0 items-center justify-between gap-2 text-txt">
                  <span className="flex min-w-0 flex-1">{c.body}</span>
                  {c.chevron === "down" ? (
                    <ChevronDown
                      className="size-5 shrink-0 text-txt2 transition-[color,translate] duration-200 group-hover/cell:translate-y-0.5 group-hover/cell:text-brand-strong"
                      strokeWidth={2.2}
                      aria-hidden
                    />
                  ) : c.chevron === "right" ? (
                    <ChevronRight
                      className="size-5 shrink-0 text-txt2 transition-[color,translate] duration-200 group-hover/cell:translate-x-0.5 group-hover/cell:text-brand-strong"
                      strokeWidth={2.2}
                      aria-hidden
                    />
                  ) : null}
                </span>
              )}
              {c.id === "domain" && domainErr ? (
                <span className="truncate text-xs text-[var(--red)]" role="alert">{domainErr}</span>
              ) : null}
            </>
          )
          const classes = cn(
            "group/cell flex min-w-0 flex-col justify-center gap-2 px-6 py-4 text-start [@media(max-width:1100px)]:px-3",
            i < 2 && "border-e border-line",
            clickable && "press w-full transition-colors duration-200 hover:bg-[var(--surface-2)]",
          )
          return clickable ? (
            <button
              key={c.id}
              type="button"
              onClick={c.onClick}
              aria-busy={c.id === "domain" ? domainBusy : undefined}
              className={classes}
            >
              {content}
            </button>
          ) : (
            <div key={c.id} className={classes}>{content}</div>
          )
        })}
      </section>

      <PickerDialog
        open={domainOpen}
        onOpenChange={setDomainOpen}
        title={t("domainSni")}
        search={t("sheetSearch")}
        items={domainItems}
        value={currentSni}
        onPick={(v) => {
          if (v === CUSTOM_SNI) {
            setCustomOpen(true)
            setCustomVal("")
            return
          }
          void applyDomain(v).then((r) => {
            if (!r.ok) setDomainErr(r.msg || t("weGenericFail"))
            else setDomainErr("")
          })
        }}
      />
    </div>
  )
}

