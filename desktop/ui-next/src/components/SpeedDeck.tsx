import { useId } from "react"
import { motion, useReducedMotion } from "motion/react"
import type { IconComponent } from "@/components/icons"
import { Activity, ArrowDown, ArrowUp, Play, RefreshCw, Square } from "@/components/icons"
import { useI18n } from "@/lib/i18n"
import { cn } from "@/lib/utils"

export type DeckPhase = "idle" | "ping" | "download" | "upload" | "done"

const STOPS = [0, 5, 10, 50, 100, 250, 500, 750, 1000]
const FRACS = [0, 0.125, 0.25, 0.375, 0.5, 0.625, 0.75, 0.875, 1]
const MARKS = [
  { value: 0, at: FRACS[0] },
  { value: 100, at: FRACS[4] },
  { value: 500, at: FRACS[6] },
  { value: 1000, at: FRACS[8] },
]
const SEGMENTS = 48

function fracFor(v: number): number {
  if (v <= STOPS[0]) return FRACS[0]
  for (let i = 1; i < STOPS.length; i++) {
    if (v <= STOPS[i]) {
      const span = STOPS[i] - STOPS[i - 1]
      const part = span > 0 ? (v - STOPS[i - 1]) / span : 0
      return FRACS[i - 1] + (FRACS[i] - FRACS[i - 1]) * part
    }
  }
  return 1
}

function smoothPath(points: { x: number; y: number }[]): string {
  if (points.length < 2) return ""
  const at = (i: number) => points[Math.min(points.length - 1, Math.max(0, i))]
  let d = `M ${points[0].x.toFixed(2)} ${points[0].y.toFixed(2)}`
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = at(i - 1)
    const p1 = at(i)
    const p2 = at(i + 1)
    const p3 = at(i + 2)
    const c1x = p1.x + (p2.x - p0.x) / 6
    const c1y = p1.y + (p2.y - p0.y) / 6
    const c2x = p2.x - (p3.x - p1.x) / 6
    const c2y = p2.y - (p3.y - p1.y) / 6
    d += ` C ${c1x.toFixed(2)} ${c1y.toFixed(2)} ${c2x.toFixed(2)} ${c2y.toFixed(2)} ${p2.x.toFixed(2)} ${p2.y.toFixed(2)}`
  }
  return d
}

function Sparkline({
  samples,
  peak,
  running,
}: {
  samples: number[]
  peak: number | null
  running: boolean
}) {
  const wash = useId().replace(/:/g, "")
  const series = samples.slice(-72)
  // A little headroom above the peak keeps a steady line from hugging the top
  // edge, so the curve reads as a measurement rather than a border.
  const max = Math.max(1, peak ?? 0, ...series) * 1.08
  const yFor = (v: number) => 28 - Math.min(1, Math.max(0, v / max)) * 24
  const points = series.map((v, i) => ({
    x: series.length === 1 ? 0 : (i / (series.length - 1)) * 100,
    y: yFor(v),
  }))
  const drawn = points.length === 1 ? [...points, { x: 100, y: points[0].y }] : points
  const line = smoothPath(drawn)
  const last = drawn.at(-1)

  return (
    <div className="relative mt-4 h-20 overflow-hidden rounded-xl border border-line bg-white/[0.02]">
      {drawn.length ? (
        <svg viewBox="0 0 100 32" preserveAspectRatio="none" className="h-full w-full" aria-hidden>
          <defs>
            <linearGradient id={`wash-${wash}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--brand)" stopOpacity="0.28" />
              <stop offset="70%" stopColor="var(--brand)" stopOpacity="0.06" />
              <stop offset="100%" stopColor="var(--brand)" stopOpacity="0" />
            </linearGradient>
          </defs>
          {[8, 16, 24].map((y) => (
            <line
              key={y}
              x1="0"
              x2="100"
              y1={y}
              y2={y}
              stroke="var(--line)"
              strokeDasharray="2 4"
              vectorEffect="non-scaling-stroke"
            />
          ))}
          <path d={`${line} L 100 32 L 0 32 Z`} fill={`url(#wash-${wash})`} />
          <path
            d={line}
            fill="none"
            stroke="var(--brand)"
            strokeWidth="3"
            strokeLinejoin="round"
            strokeLinecap="round"
            opacity="0.22"
            style={{ filter: "blur(3px)" }}
            vectorEffect="non-scaling-stroke"
          />
          <path
            d={line}
            fill="none"
            stroke="var(--brand)"
            strokeWidth="1.5"
            strokeLinejoin="round"
            strokeLinecap="round"
            vectorEffect="non-scaling-stroke"
          />
        </svg>
      ) : (
        <div className="absolute inset-x-4 bottom-4 border-t border-dashed border-line" />
      )}
      {last ? (
        <span
          className="absolute right-1.5 size-1.5 -translate-y-1/2 rounded-full bg-[var(--brand)] shadow-[0_0_6px_var(--brand-mid)]"
          style={{ top: `${(last.y / 32) * 100}%` }}
          aria-hidden
        >
          {running ? (
            <span className="absolute inset-0 rounded-full border border-[var(--brand)] motion-safe:animate-ping" />
          ) : null}
        </span>
      ) : null}
    </div>
  )
}

export function SpeedDeck({
  display,
  value,
  unit,
  phase,
  samples,
  peak,
  hint,
  icon: PhaseIcon,
  onStart,
  onStop,
}: {
  display: string
  value: number
  unit: string
  phase: DeckPhase
  samples: number[]
  peak: number | null
  hint: string
  icon: IconComponent
  onStart: () => void
  onStop: () => void
}) {
  const { t } = useI18n()
  const calm = useReducedMotion()
  const running = phase === "ping" || phase === "download" || phase === "upload"
  const idle = phase === "idle"
  const done = phase === "done"
  const throughput = idle || phase === "download" || phase === "upload" || (done && unit !== "ms")
  const active = phase === "ping" ? "ping" : phase === "download" ? "download" : phase === "upload" ? "upload" : null
  const frac = fracFor(Math.max(0, value))
  const lit = Math.round(frac * SEGMENTS)
  const phaseLabel = idle
    ? t("idle")
    : done
      ? t("doneLabel")
      : phase === "ping"
        ? t("pingTitle")
        : phase === "download"
          ? t("chDown")
          : t("chUp")
  const sub = hint || t("speedTag")

  const steps = [
    { id: "ping", label: t("pingTitle"), Icon: Activity },
    { id: "download", label: t("chDown"), Icon: ArrowDown },
    { id: "upload", label: t("chUp"), Icon: ArrowUp },
  ] as const

  return (
    <div className="flex min-h-[360px] w-full max-w-[620px] flex-col">
      <div className="flex flex-wrap items-center gap-2">
        {steps.map((step) => {
          const on = active === step.id
          return (
            <span
              key={step.id}
              className={cn(
                "flex h-7 items-center gap-1.5 rounded-full border px-2.5 text-[10px] font-semibold uppercase tracking-[0.12em] transition-colors duration-300",
                on
                  ? "border-[var(--brand-line)] bg-[var(--brand-bg)] text-txt"
                  : "border-line text-txt3",
              )}
            >
              <step.Icon
                className={cn("size-3", on ? "text-brand-strong" : "text-txt3")}
                strokeWidth={1.8}
                aria-hidden
              />
              {step.label}
              {on && running ? (
                <span className="size-1.5 rounded-full bg-brand-strong motion-safe:animate-pulse" aria-hidden />
              ) : null}
            </span>
          )
        })}
      </div>

      <div className="mt-5 flex flex-wrap items-end justify-between gap-5">
        <motion.div
          key={phase}
          initial={calm ? false : { opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: calm ? 0 : 0.26, ease: [0.22, 1, 0.36, 1] }}
          className="min-w-0 flex-1"
        >
          <div className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.18em] text-txt3">
            <PhaseIcon className={cn("size-3.5", running ? "text-brand-strong" : "text-txt3")} strokeWidth={1.8} aria-hidden />
            {phaseLabel}
          </div>
          <div className="mt-1 flex items-baseline gap-3">
            <span className="font-display text-[68px] font-semibold leading-[0.9] tracking-[-0.06em] tabular-nums text-txt [@media(max-width:640px)]:text-5xl">
              {display}
            </span>
            <span className="font-mono text-sm text-txt2">{unit}</span>
          </div>
          <p className="mt-2 max-w-[48ch] text-xs leading-relaxed text-txt3">{sub}</p>
        </motion.div>

        {running ? (
          <button
            type="button"
            onClick={onStop}
            className="press flex h-11 shrink-0 items-center gap-2 rounded-xl border border-[var(--red-line)] bg-[var(--red-bg)] px-5 text-sm font-medium text-[var(--red)] transition-colors hover:border-[var(--red)] hover:bg-[var(--red-bg)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--red-line)]"
          >
            <Square className="size-3.5" strokeWidth={2} aria-hidden />
            {t("stop")}
          </button>
        ) : (
          <button
            type="button"
            onClick={onStart}
            className="press flex h-11 shrink-0 items-center gap-2 rounded-xl bg-[var(--brand)] px-5 text-sm font-semibold text-[var(--on-brand)] transition-[filter] hover:brightness-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-line)]"
          >
            {done ? (
              <RefreshCw className="size-3.5" strokeWidth={2} aria-hidden />
            ) : (
              <Play className="size-3.5" fill="currentColor" strokeWidth={0} aria-hidden />
            )}
            {done ? t("startAgain") : t("startTest")}
          </button>
        )}
      </div>

      <div className="mt-auto pt-6">
        {throughput ? (
          <div>
            <div className="relative flex h-3 items-end gap-[3px]">
              {Array.from({ length: SEGMENTS }, (_, i) => {
                const on = i < lit
                const lead = on && i === lit - 1
                return (
                  <span
                    key={i}
                    className={cn(
                      "flex-1 rounded-full transition-[height,background-color] duration-300",
                      on ? "bg-[var(--brand)]" : "bg-[var(--line)]",
                      lead ? "h-3 shadow-[0_0_8px_var(--brand-mid)]" : on ? "h-2" : "h-1",
                    )}
                    style={{ transitionDelay: `${i * 3}ms` }}
                  />
                )
              })}
              {peak !== null && peak > 0 ? (
                <span
                  className="absolute -top-1.5 h-2 w-px -translate-x-1/2 bg-[var(--txt2)]"
                  style={{ left: `${fracFor(peak) * 100}%` }}
                  aria-hidden
                />
              ) : null}
            </div>
            <div className="relative mt-2 h-4 font-mono text-[10px] text-txt3">
              {MARKS.map((mark) => (
                <span
                  key={mark.value}
                  className="absolute top-0"
                  style={{
                    left: `${mark.at * 100}%`,
                    transform: mark.at === 0 ? undefined : mark.at === 1 ? "translateX(-100%)" : "translateX(-50%)",
                  }}
                >
                  {mark.value}
                </span>
              ))}
            </div>
          </div>
        ) : (
          <div className="flex h-3 items-center gap-3 text-[10px] font-semibold uppercase tracking-[0.16em] text-txt3">
            <span className="h-px flex-1 bg-line" />
            <span className="flex items-center gap-1.5">
              <span className={cn("size-1.5 rounded-full", running ? "bg-brand-strong motion-safe:animate-pulse" : "bg-txt3")} />
              {running ? t("measuring") : t("doneLabel")}
            </span>
            <span className="h-px flex-1 bg-line" />
          </div>
        )}

        <Sparkline samples={samples} peak={peak} running={running} />
      </div>
    </div>
  )
}
