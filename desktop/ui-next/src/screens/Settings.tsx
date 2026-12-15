import { useCallback, useEffect, useRef, useState } from "react"
import { AnimatePresence, motion, useReducedMotion } from "motion/react"
import {
  ArrowsOutSimple,
  Check,
  ChevronDown,
  CreditCard,
  Download,
  Globe,
  Languages,
  Link2,
  Loader2,
  MonitorPlay,
  PaintBrush,
  Palette,
  Plus,
  RefreshCw,
  Settings2,
  ShieldOff,
  TextAa,
  type IconComponent,
} from "@/components/icons"
import { CardDialog } from "@/components/CardDialog"
import { Toggle } from "@/components/Toggle"
import { Segmented } from "@/components/Segmented"
import { Tip } from "@/components/Tip"
import { PickerDialog, type PickerItem } from "@/components/PickerDialog"
import { useApp } from "@/state/app"
import { useTheme } from "@/state/theme"
import { useScale } from "@/state/scale"
import { fmtQuota, quotaLogout, quotaRefresh, useQuota } from "@/state/quota"
import { WeQuotaDialog } from "@/components/WeQuotaDialog"
import { WeMark } from "@/components/WeMark"
import { useI18n } from "@/lib/i18n"
import { api, type CredentialState } from "@/lib/ipc"
import { displayHost } from "@/lib/format"
import { cn } from "@/lib/utils"

/**
 * Settings is split into categories instead of one long scroll: a quiet index
 * on the start side and one surface on the end side. The rail already names
 * the screen, so the only heading here is the active category.
 */

type Cat = "appearance" | "app" | "cards" | "connection" | "updates" | "links"

const CATS: Array<{
  id: Cat
  icon: IconComponent
  labelKey: "setAppearanceGroup" | "setAppGroup" | "setCardGroup" | "setConnGroup" | "setUpdGroup" | "setLinksGroup"
  descKey:
    | "setAppearanceDesc"
    | "setAppDesc"
    | "setCardDesc"
    | "setConnDesc"
    | "setUpdDesc"
    | "setLinksDesc"
}> = [
  { id: "appearance", icon: Palette, labelKey: "setAppearanceGroup", descKey: "setAppearanceDesc" },
  { id: "app", icon: Settings2, labelKey: "setAppGroup", descKey: "setAppDesc" },
  { id: "cards", icon: CreditCard, labelKey: "setCardGroup", descKey: "setCardDesc" },
  { id: "connection", icon: ShieldOff, labelKey: "setConnGroup", descKey: "setConnDesc" },
  { id: "updates", icon: Download, labelKey: "setUpdGroup", descKey: "setUpdDesc" },
  { id: "links", icon: Link2, labelKey: "setLinksGroup", descKey: "setLinksDesc" },
]

/** The WE mark in a ring, the way the quota card on Home wears it. */
function WeIcon() {
  return (
    <span className="grid size-10 place-items-center rounded-full border border-white/[0.11] bg-[var(--surface-2)] text-txt">
      <WeMark className="w-[23px]" />
    </span>
  )
}

function Row({
  icon: Icon,
  title,
  body,
  note,
  control,
}: {
  icon: React.ComponentType<{ className?: string; strokeWidth?: number; "aria-hidden"?: boolean }>
  title: React.ReactNode
  body?: React.ReactNode
  note?: React.ReactNode
  control: React.ReactNode
}) {
  return (
    <div className="group flex h-20 items-center gap-4 border-b border-line px-6 transition-colors duration-150 last:border-b-0 hover:bg-white/[0.018] max-[760px]:h-auto max-[760px]:flex-wrap max-[760px]:gap-y-3 max-[760px]:py-4">
      <span className="grid size-10 shrink-0 place-items-center text-txt2">
        <Icon className="size-6" strokeWidth={1.7} aria-hidden />
      </span>
      <div className="min-w-0 flex-1">
        <h3 className="text-base font-medium text-txt">{title}</h3>
        {body ? <p className="mt-1 break-words text-sm leading-relaxed text-txt2">{body}</p> : null}
        {note ? <div className="mt-1 text-xs leading-snug text-txt3">{note}</div> : null}
      </div>
      <div className="flex shrink-0 items-center gap-2 max-[760px]:w-full max-[760px]:justify-start">{control}</div>
    </div>
  )
}

const AUTOSTART_CACHE = "qc-autostart"

function WeQuotaRows() {
  const { t } = useI18n()
  const q = useQuota()
  const [quotaOpen, setQuotaOpen] = useState(false)
  const busy = q.phase === "busy"
  const remaining = q.units.find((u) => u.total > 0)

  return (
    <>
      <Row
        icon={WeIcon}
        title={t("weQuota")}
        body={
          q.linked && remaining ? (
            <span className="flex items-baseline gap-2">
              <span className="font-display text-base font-semibold tabular-nums text-txt">{fmtQuota(remaining.remain)}</span>
              {t("weLeftShort")}
            </span>
          ) : (
            t("weNotLinked")
          )
        }
        control={
          q.linked ? (
            <>
              <Tip text={t("weRefresh")} align="end">
                <button
                  type="button"
                  onClick={() => void quotaRefresh(true)}
                  disabled={busy}
                  className="press flex h-10 items-center gap-2 whitespace-nowrap rounded-lg border border-line bg-white/[0.03] px-4 text-sm text-txt transition-colors hover:border-[var(--brand-line)]"
                >
                  {busy ? <Loader2 className="size-3 animate-spin" aria-hidden /> : <RefreshCw className="size-3" aria-hidden />}
                  {t("weRefresh")}
                </button>
              </Tip>
              <button
                type="button"
                onClick={() => void quotaLogout()}
                className="press flex h-10 items-center whitespace-nowrap rounded-lg border border-line bg-transparent px-4 text-sm text-txt2 transition-colors hover:border-[var(--red-line)] hover:text-txt"
              >
                {t("weUnlink")}
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => setQuotaOpen(true)}
              className="press flex h-10 items-center rounded-lg bg-[var(--brand)] px-6 text-sm font-medium text-[var(--on-brand)] transition-[filter] hover:brightness-110"
            >
              {t("weLink")}
            </button>
          )
        }
      />
      <WeQuotaDialog open={quotaOpen} onOpenChange={setQuotaOpen} />
    </>
  )
}

/** One small, quiet action inside a cards row. */
const CARD_ACTION =
  "press flex h-8 items-center whitespace-nowrap rounded-lg border border-line bg-white/[0.025] px-2.5 text-xs text-txt2 transition-colors hover:border-[var(--brand-line)] hover:text-txt disabled:cursor-default disabled:opacity-50"

export function Settings({ onHome }: { onHome?: () => void }) {
  const calm = useReducedMotion()
  const { t, lang, setLang } = useI18n()
  const [cat, setCat] = useState<Cat>("appearance")

  // The Cards panel needs the whole roster, not just the active card.
  const {
    cards,
    cardUuid,
    pickCard,
    removeCard,
    refresh: refreshAppState,
    provisioning,
    provisionIncluded,
    status,
    update,
    updateState,
    updateError,
    checkUpdates,
    applyUpdate,
    updatePct,
    version,
    updateChannel,
    setUpdateChannel,
  } = useApp()

  const [killArmed, setKillArmed] = useState(false)
  const [killBlocked, setKillBlocked] = useState(false)
  // The command now reports when the firewall rule did not move, instead of
  // logging success for a block that never landed. Without this the toggle
  // would just appear dead: an unhandled rejection leaves it where it is.
  const [killMsg, setKillMsg] = useState("")
  const refreshKill = () => {
    void api
      .killSwitchState()
      .then((s) => {
        setKillArmed(Boolean(s?.armed))
        setKillBlocked(Boolean(s?.blocked))
      })
      .catch(() => undefined)
  }
  useEffect(() => {
    refreshKill()
    const id = window.setInterval(refreshKill, 4000)
    return () => window.clearInterval(id)
  }, [])

  const { theme, setTheme, themes, font, setFont, fonts, accent, setAccent } = useTheme()
  const { scale, setScale, scales } = useScale()
  const [fontOpen, setFontOpen] = useState(false)
  const currentFont = fonts.find((entry) => entry.id === font) ?? fonts[0]
  const fontItems: PickerItem[] = fonts.map((entry) => ({
    value: entry.id,
    label: entry.label,
    sub: entry.bundled ? t("fontBundled") : t("fontSystem"),
    style: { fontFamily: entry.stack },
  }))

  const [credMap, setCredMap] = useState<Record<string, CredentialState>>({})
  const [cardDialog, setCardDialog] = useState<{ mode: "add" | "repair"; uuid?: string } | null>(null)
  const [removing, setRemoving] = useState<string | null>(null)

  const refreshCreds = useCallback(() => {
    if (cards.length === 0) {
      setCredMap({})
      return
    }
    let alive = true
    void Promise.all(
      cards.map(async (c) => {
        const state = await api.credentialState(c.uuid).catch(() => "unreadable" as CredentialState)
        return [c.uuid, state] as const
      }),
    ).then((entries) => {
      if (!alive) return
      setCredMap(Object.fromEntries(entries))
    })
    return () => {
      alive = false
    }
  }, [cards])

  useEffect(() => {
    const stop = refreshCreds()
    return stop
  }, [refreshCreds])

  const getIncluded = async () => {
    const ok = await provisionIncluded()
    if (ok) onHome?.()
  }

  const [startup, setStartup] = useState(() => {
    try {
      return localStorage.getItem(AUTOSTART_CACHE) === "1"
    } catch {
      return false
    }
  })
  const [startupMsg, setStartupMsg] = useState("")
  const startupBusyRef = useRef(false)

  useEffect(() => {
    let alive = true
    api
      .autostartGet()
      .then((v) => {
        if (!alive) return
        setStartup(v === true)
        try {
          localStorage.setItem(AUTOSTART_CACHE, v === true ? "1" : "0")
        } catch {
          /* private mode: the cache just does not stick */
        }
      })
      .catch(() => {
        /* engine without the setting: stays as shown */
      })
    return () => {
      alive = false
    }
  }, [])

  const flipStartup = async (next: boolean) => {
    if (startupBusyRef.current) return
    startupBusyRef.current = true
    setStartup(next)
    setStartupMsg("")
    try {
      await api.autostartSet(next)
      try {
        localStorage.setItem(AUTOSTART_CACHE, next ? "1" : "0")
      } catch {
        /* ignore */
      }
    } catch {
      setStartup(!next)
      setStartupMsg(t("startupFail"))
    } finally {
      startupBusyRef.current = false
    }
  }

  const cur = version || update?.current
  const updateText =
    updateState === "checking"
      ? t("upChecking")
      : updateState === "latest" && update
        ? t("upToDate")
        : updateState === "available" && update
          ? t("upOut").replace("{v}", update.latest)
          : updateState === "installing"
            ? t("upInstalling")
            : updateState === "error"
              ? updateError || t("upFail")
              : cur
                ? t("upCur").replace("{v}", cur)
                : ""

  const checking = updateState === "checking"
  const installing = updateState === "installing"
  const offered = updateState === "available" || installing
  const currentCat = CATS.find((c) => c.id === cat) ?? CATS[0]

  const appearance = (
    <>
      <div className="flex items-start gap-4 border-b border-line px-6 py-5 max-[760px]:flex-col max-[760px]:gap-y-3">
        <span className="grid size-10 shrink-0 place-items-center text-txt2">
          <Palette className="size-6" strokeWidth={1.7} aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="text-base font-medium text-txt">{t("themeTitle")}</h3>
          <p className="mt-1 text-sm leading-relaxed text-txt2">{t("themeBody")}</p>
          <div className="mt-4 grid grid-cols-4 gap-x-2 gap-y-4 lg:grid-cols-8">
            {themes.map((option) => {
              const active = option.id === theme
              return (
                <button
                  key={option.id}
                  type="button"
                  onClick={() => setTheme(option.id)}
                  aria-pressed={active}
                  aria-label={t(option.labelKey)}
                  className="group flex min-w-0 flex-col items-center gap-2 focus-visible:outline-none"
                >
                  <span className="relative grid size-[56px] place-items-center rounded-full bg-white/[0.055]">
                    <span
                      className={cn(
                        "grid size-12 grid-cols-2 grid-rows-2 gap-px overflow-hidden rounded-full border border-white/20 bg-white/20 transition-transform duration-200 group-hover:scale-105",
                        active && "ring-2 ring-[var(--brand)] ring-offset-2 ring-offset-[var(--bg)]",
                      )}
                      aria-hidden
                    >
                      <span style={{ background: option.preview.bg }} />
                      <span style={{ background: option.preview.panel }} />
                      <span style={{ background: option.preview.text }} />
                      <span style={{ background: option.accent }} />
                    </span>
                    {active ? (
                      <span className="absolute -bottom-0.5 -end-0.5 grid size-4 place-items-center rounded-full bg-[var(--brand)] text-[var(--on-brand)] ring-2 ring-[var(--bg)]">
                        <Check className="size-2.5" aria-hidden />
                      </span>
                    ) : null}
                  </span>
                  <span
                    className={cn(
                      "w-full truncate text-center text-[11px] leading-tight",
                      active ? "font-medium text-txt" : "text-txt2",
                    )}
                  >
                    {t(option.labelKey)}
                  </span>
                </button>
              )
            })}
          </div>
        </div>
      </div>

      <Row
        icon={PaintBrush}
        title={t("accentTitle")}
        body={t("accentBody")}
        control={
          <div className="flex items-center gap-3">
            <span className="font-mono text-xs text-txt2">{accent.toUpperCase()}</span>
            <label
              className="relative size-9 cursor-pointer overflow-hidden rounded-lg border border-line"
              style={{ background: accent }}
            >
              <input
                type="color"
                value={accent}
                onChange={(e) => setAccent(e.target.value)}
                aria-label={t("accentTitle")}
                className="absolute inset-0 size-full cursor-pointer opacity-0"
              />
            </label>
          </div>
        }
      />

      <Row
        icon={TextAa}
        title={t("fontTitle")}
        body={t("fontBody")}
        control={
          <button
            type="button"
            onClick={() => setFontOpen(true)}
            className="flex h-10 w-[220px] max-w-full items-center justify-between gap-3 rounded-lg border border-line bg-[var(--surface-2)] px-3 text-sm text-txt transition-colors duration-200 hover:border-[var(--brand-line)]"
          >
            <span className="truncate" style={{ fontFamily: currentFont.stack }}>
              {currentFont.label}
            </span>
            <ChevronDown className="size-4 shrink-0 text-txt3" aria-hidden />
          </button>
        }
      />

      <Row
        icon={ArrowsOutSimple}
        title={t("scaleTitle")}
        body={t("scaleBody")}
        control={
          <Segmented
            boxed
            className="h-10 w-[330px]"
            id="scale"
            value={String(scale)}
            options={scales.map((value) => ({
              value: String(value),
              label: `${Math.round(value * 100)}%`,
            }))}
            onChange={(value) => setScale(Number(value))}
          />
        }
      />
    </>
  )

  const app = (
    <>
      <Row
        icon={Languages}
        title={t("language")}
        body={lang === "ar" ? t("langArabic") : t("langEnglish")}
        control={
          <Segmented
            boxed
            className="h-10 w-[150px]"
            id="lang"
            value={lang}
            onChange={(l) => setLang(l)}
            options={[
              { value: "en", label: "EN" },
              { value: "ar", label: t("langArabic") },
            ]}
          />
        }
      />
      <Row
        icon={MonitorPlay}
        title={t("startupTitle")}
        body={t("startupBody")}
        note={startupMsg ? <span className="text-[var(--red)]">{startupMsg}</span> : null}
        control={<Toggle on={startup} busy={false} onFlip={() => void flipStartup(!startup)} label={t("startupTitle")} />}
      />
    </>
  )

  const cardsPanel =
    cards.length === 0 ? (
      <div className="flex flex-col items-start gap-3 px-6 py-6">
        <p className="max-w-[520px] text-sm leading-relaxed text-txt2">
          {status || t("cardNoCardsBody")}
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void getIncluded()}
            disabled={provisioning}
            className="press flex h-9 items-center gap-2 rounded-lg bg-[var(--brand)] px-3.5 text-sm font-medium text-[var(--on-brand)] transition-[filter] hover:brightness-110 disabled:cursor-default disabled:opacity-60"
          >
            {provisioning && <Loader2 className="size-3 animate-spin" aria-hidden />}
            {provisioning ? t("provisioningCard") : t("provisionGet")}
          </button>
          <button
            type="button"
            onClick={() => setCardDialog({ mode: "add" })}
            className="press flex h-9 items-center rounded-lg border border-line bg-white/[0.03] px-3.5 text-sm text-txt transition-colors hover:border-[var(--brand-line)]"
          >
            {t("cardAdd")}
          </button>
        </div>
      </div>
    ) : (
      <div className="divide-y divide-line">
        {cards.map((c) => {
          const active = c.uuid === cardUuid
          const cred = credMap[c.uuid]
          return (
            <div
              key={c.uuid}
              className={cn(
                "flex items-center gap-4 px-6 py-4 transition-colors",
                active ? "bg-white/[0.028]" : "hover:bg-white/[0.012]",
              )}
            >
              <span className="grid size-10 shrink-0 place-items-center rounded-xl border border-line bg-[var(--surface-2)] text-txt2">
                <CreditCard className="size-5" aria-hidden />
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex min-w-0 flex-wrap items-center gap-2">
                  <span className="truncate text-sm font-medium text-txt">{c.name}</span>
                  {active ? (
                    <span className="flex shrink-0 items-center gap-1 rounded-md border border-line bg-white/[0.04] px-1.5 py-0.5 text-[11px] leading-none text-txt2">
                      <Check className="size-2.5" aria-hidden />
                      {t("cardActive")}
                    </span>
                  ) : null}
                </div>
                <p className="mt-1 truncate font-mono text-xs text-txt2" dir="ltr">
                  {c.card_type} · {displayHost(c.sni) || "-"}
                </p>
                {cred === "present" ? (
                  <p className="mt-1 text-xs leading-snug text-txt3">{t("cardManagedShort")}</p>
                ) : cred === "missing" ? (
                  <p className="mt-1 text-xs leading-snug text-[var(--red)]">{t("cardMissingShort")}</p>
                ) : cred === "unreadable" ? (
                  <p className="mt-1 text-xs leading-snug text-[var(--red)]">{t("cardUnreadableShort")}</p>
                ) : null}
              </div>
              <div className="flex shrink-0 flex-wrap items-center justify-end gap-1.5">
                {!active ? (
                  <button
                    type="button"
                    className={CARD_ACTION}
                    onClick={() => {
                      pickCard(c.uuid)
                      setRemoving(null)
                    }}
                  >
                    {t("cardUse")}
                  </button>
                ) : null}
                <button
                  type="button"
                  className={CARD_ACTION}
                  onClick={() => setCardDialog({ mode: "repair", uuid: c.uuid })}
                >
                  {cred === "present" ? t("cardReplace") : t("cardRepair")}
                </button>
                <button
                  type="button"
                  className={cn(
                    CARD_ACTION,
                    removing === c.uuid &&
                      "border-[var(--red-line)] bg-[var(--red-bg)] text-[var(--red)] hover:border-[var(--red-line)] hover:text-[var(--red)]",
                  )}
                  onClick={() => {
                    if (removing === c.uuid) {
                      setRemoving(null)
                      void removeCard(c.uuid).then(() => refreshAppState())
                    } else {
                      setRemoving(c.uuid)
                    }
                  }}
                >
                  {removing === c.uuid ? t("cardRemoveConfirm") : t("cardRemove")}
                </button>
              </div>
            </div>
          )
        })}
      </div>
    )

  const connection = (
    <>
      <Row
        icon={ShieldOff}
        title={t("killTitle")}
        body={
          <span>
            {t("killBody")}
            {killBlocked ? (
              <span className="mt-1 block text-[var(--red)]">{t("killBlocked")}</span>
            ) : null}
          </span>
        }
        note={killMsg ? <span className="text-[var(--red)]">{killMsg}</span> : null}
        control={
          <span className="flex items-center gap-2">
            {killBlocked ? (
              <button
                type="button"
                onClick={() =>
                  void api
                    .killSwitchRelease()
                    .then(() => window.setTimeout(refreshKill, 2500))
                    .catch(() => setKillMsg(t("killFail")))
                }
                className="press h-8 rounded-lg border border-[var(--red-line)] bg-[var(--red-bg)] px-3 text-xs text-[var(--red)]"
              >
                {t("killRelease")}
              </button>
            ) : null}
            <Toggle
              on={killArmed}
              busy={false}
              onFlip={() => {
                const next = !killArmed
                setKillMsg("")
                void api
                  .killSwitchSet(next)
                  .then(() => setKillArmed(next))
                  .catch(() => setKillMsg(t("killFail")))
              }}
              label={t("killTitle")}
            />
          </span>
        }
      />
      <WeQuotaRows />
    </>
  )

  const updates = (
    <>
      <Row
        icon={Download}
        title={
          <span className="flex flex-wrap items-baseline gap-x-2">
            {t("chCur")}
            <span className="font-display text-sm font-semibold tabular-nums text-txt">{cur || "-"}</span>
          </span>
        }
        body={
          <span aria-live="polite" className="flex min-w-0 items-center gap-2">
            <span
              aria-hidden
              className={cn(
                "size-1.5 shrink-0 rounded-full transition-colors",
                updateState === "latest"
                  ? "bg-[var(--green)]"
                  : updateState === "error"
                    ? "bg-[var(--red)]"
                    : updateState === "idle"
                      ? "bg-[var(--line-strong)]"
                      : "bg-[var(--brand-vivid)]",
                updateState === "checking" && "motion-safe:animate-pulse",
              )}
            />
            <AnimatePresence mode="wait" initial={false}>
              <motion.span
                key={updateText}
                initial={calm ? false : { opacity: 0, y: 2 }}
                animate={{ opacity: 1, y: 0 }}
                exit={calm ? { opacity: 0 } : { opacity: 0, y: -2 }}
                transition={{ duration: calm ? 0 : 0.14, ease: [0.22, 1, 0.36, 1] }}
                className="truncate"
              >
                {updateText}
              </motion.span>
            </AnimatePresence>
          </span>
        }
        control={
          <>
            <button
              type="button"
              onClick={() => void checkUpdates()}
              disabled={checking}
              className="press flex h-10 items-center gap-2 whitespace-nowrap rounded-lg border border-line bg-white/[0.03] px-4 text-sm text-txt transition-colors hover:border-[var(--brand-line)] disabled:cursor-default"
            >
              {checking ? <Loader2 className="size-3 animate-spin" aria-hidden /> : <RefreshCw className="size-3" aria-hidden />}
              {checking ? t("upChecking") : t("upCheck")}
            </button>
            {offered && (
              <button
                type="button"
                onClick={() => void applyUpdate()}
                disabled={installing}
                className="press flex h-10 items-center whitespace-nowrap rounded-lg bg-[var(--brand)] px-4 text-sm font-medium text-[var(--on-brand)] transition-[filter] hover:brightness-110 disabled:cursor-default"
              >
                {installing ? (updatePct !== null ? `${updatePct}%` : t("upInstalling")) : t("upGet")}
              </button>
            )}
          </>
        }
      />
      <Row
        icon={RefreshCw}
        title={t("chTitle")}
        body={
          <span className={updateChannel === "experimental" ? "text-[var(--amber)]" : undefined}>
            {updateChannel === "experimental" ? t("chExpBody") : t("chStableBody")}
          </span>
        }
        control={
          <Segmented
            boxed
            className="h-10 w-[250px]"
            id="chan"
            value={updateChannel}
            options={[
              { value: "normal", label: t("chStable") },
              { value: "experimental", label: t("chExp") },
            ]}
            onChange={(v) => {
              if (v !== updateChannel) void setUpdateChannel(v)
            }}
          />
        }
      />
    </>
  )

  const links = (
    <>
      <Row
        icon={Link2}
        title={t("githubTitle")}
        body={<span className="font-mono text-xs" dir="ltr">github.com/YousefMohiey</span>}
        control={
          <button
            type="button"
            onClick={() => void api.openPage("https://github.com/YousefMohiey")}
            className="press flex h-10 items-center whitespace-nowrap rounded-lg border border-line bg-white/[0.03] px-4 text-sm text-txt transition-colors hover:border-[var(--brand-line)]"
          >
            {t("githubOpen")}
          </button>
        }
      />
      <Row
        icon={Globe}
        title={t("websiteTitle")}
        body={<span className="font-mono text-xs" dir="ltr">quotavpn.app</span>}
        control={
          <button
            type="button"
            onClick={() => void api.openPage("https://quotavpn.app/")}
            className="press flex h-10 items-center whitespace-nowrap rounded-lg border border-line bg-white/[0.03] px-4 text-sm text-txt transition-colors hover:border-[var(--brand-line)]"
          >
            {t("websiteOpen")}
          </button>
        }
      />
    </>
  )

  return (
    <div className="w-full pb-6">
      <div className="grid gap-5 lg:grid-cols-[218px_minmax(0,1fr)] lg:gap-6">
        <nav aria-label={t("settingsSections")} className="min-w-0 lg:sticky lg:top-14 lg:self-start">
          <div className="grid grid-cols-3 gap-1.5 lg:flex lg:flex-col lg:gap-1">
            {CATS.map((c) => {
              const active = c.id === cat
              const Icon = c.icon
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setCat(c.id)}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "press flex shrink-0 items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm transition-colors lg:w-full",
                    active
                      ? "bg-white/[0.065] text-txt"
                      : "text-txt2 hover:bg-white/[0.03] hover:text-txt",
                  )}
                >
                  <Icon
                    className={cn("size-[18px] shrink-0", active ? "text-[var(--brand)]" : "text-txt3")}
                    aria-hidden
                  />
                  <span className="whitespace-nowrap">{t(c.labelKey)}</span>
                </button>
              )
            })}
          </div>
        </nav>

        <section
          aria-label={t(currentCat.labelKey)}
          className="min-w-0 overflow-hidden rounded-[var(--r-card)] border border-line bg-[var(--panel)] shadow-[inset_0_1px_0_var(--line)]"
        >
          <header className="flex items-start justify-between gap-4 border-b border-line px-6 pb-5 pt-5">
            <div className="min-w-0">
              <h2 className="text-base font-semibold text-txt">{t(currentCat.labelKey)}</h2>
              <p className="mt-1 max-w-[560px] text-sm leading-relaxed text-txt2">{t(currentCat.descKey)}</p>
            </div>
            {cat === "cards" ? (
              <button
                type="button"
                onClick={() => setCardDialog({ mode: "add" })}
                className="press flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg bg-[var(--brand)] px-3.5 text-sm font-medium text-[var(--on-brand)] transition-[filter] hover:brightness-110"
              >
                <Plus className="size-3.5" aria-hidden />
                {t("cardAdd")}
              </button>
            ) : null}
          </header>
          <div>
            {cat === "appearance"
              ? appearance
              : cat === "app"
                ? app
                : cat === "cards"
                  ? cardsPanel
                  : cat === "connection"
                    ? connection
                    : cat === "updates"
                      ? updates
                      : links}
          </div>
        </section>
      </div>

      <CardDialog
        open={!!cardDialog}
        onOpenChange={(o) => {
          if (!o) setCardDialog(null)
        }}
        mode={cardDialog?.mode ?? "add"}
        cardId={cardDialog?.uuid}
        onSaved={async () => {
          await refreshAppState()
          onHome?.()
        }}
      />

      <PickerDialog
        open={fontOpen}
        onOpenChange={setFontOpen}
        title={t("fontTitle")}
        search={t("fontSearch")}
        items={fontItems}
        value={font}
        onPick={setFont}
      />
    </div>
  )
}
