import { useMemo } from "react"
import type { IconComponent } from "@/components/icons"
import { useI18n } from "@/lib/i18n"
import { cn } from "@/lib/utils"

// The 0.7.5 dial, brought back: a 270 degree ring, the nine original stops,
// a translucent needle and the reading in the bottom opening. The ring and the
// needle are drawn with the active theme, and GO is half the face instead of
// the 216px disc that swallowed the scale. The track and labels stay faintly
// visible at rest so a smaller GO still sits inside an instrument.

const VIEW = 300
const C = VIEW / 2
const START = -135
const SWEEP = 270

const R_ARC = 136.5
const STROKE = 24
const R_LABEL = 101.5
const R_TIP = 89
const NEEDLE_BASE_W = 21
const NEEDLE_TIP_W = 10.5

const STOPS = [0, 5, 10, 50, 100, 250, 500, 750, 1000]
const FRACS = [0, 0.125, 0.25, 0.375, 0.5, 0.625, 0.75, 0.875, 1]

const pt = (r: number, deg: number) => {
  const a = (deg * Math.PI) / 180
  return { x: C + r * Math.sin(a), y: C - r * Math.cos(a) }
}

const angleFor = (frac: number) => START + SWEEP * Math.max(0, Math.min(1, frac))

/** Where a speed sits on the dial: linear inside each scale segment. */
const fracFor = (v: number): number => {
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

export type DialPhase = "idle" | "ping" | "download" | "upload" | "done"

export function SpeedDial({
  display,
  value,
  unit,
  icon: Icon,
  phase,
  runId,
  onStart,
}: {
  display: string
  value: number
  unit: string
  icon: IconComponent
  phase: DialPhase
  runId: number
  onStart: () => void
}) {
  const { t } = useI18n()
  const idle = phase === "idle"
  const running = phase === "ping" || phase === "download" || phase === "upload"
  const atRest = idle || phase === "done"

  const frac = fracFor(value)
  const needleDeg = angleFor(frac)

  const arcLen = 2 * Math.PI * R_ARC * (SWEEP / 360)
  const arcStart = pt(R_ARC, START)
  const arcEnd = pt(R_ARC, START + SWEEP)
  const arcPath = `M ${arcStart.x.toFixed(2)} ${arcStart.y.toFixed(2)} A ${R_ARC} ${R_ARC} 0 1 1 ${arcEnd.x.toFixed(2)} ${arcEnd.y.toFixed(2)}`

  const b = NEEDLE_BASE_W / 2
  const tipW = NEEDLE_TIP_W / 2
  const needlePath = `M ${C - b} ${C} L ${C - tipW} ${C - R_TIP} L ${C + tipW} ${C - R_TIP} L ${C + b} ${C} Z`

  const labels = useMemo(
    () =>
      STOPS.map((s, i) => ({
        s,
        pos: pt(R_LABEL, angleFor(FRACS[i])),
      })),
    [],
  )

  return (
    <div className="relative h-[clamp(220px,42vh,300px)] w-[clamp(220px,42vh,300px)]">
      <svg viewBox={`0 0 ${VIEW} ${VIEW}`} className="h-full w-full" aria-hidden focusable="false">
        <defs>
          <linearGradient id="qcDialFill" x1="0" y1="0.8" x2="1" y2="0.2">
            <stop offset="0" stopColor="var(--brand-strong)" />
            <stop offset="1" stopColor="var(--brand)" />
          </linearGradient>
          <linearGradient id="qcDialNeedle" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="var(--txt)" stopOpacity="0.95" />
            <stop offset="0.65" stopColor="var(--txt2)" stopOpacity="0.65" />
            <stop offset="1" stopColor="var(--txt3)" stopOpacity="0.35" />
          </linearGradient>
        </defs>

        {/* The frame is the instrument, not the button. It sits faintly behind
            GO at rest, then comes up to full strength while a run is live. */}
        <g style={{ opacity: atRest ? 0.38 : 1, transition: "opacity 300ms var(--ease-out)" }}>
          <path
            d={arcPath}
            fill="none"
            stroke="var(--line-strong)"
            strokeWidth={STROKE}
            strokeLinecap="butt"
            opacity="0.85"
          />

          <g key={runId}>
            {labels.map(({ s, pos }, i) => (
              <text
                key={s}
                x={pos.x.toFixed(2)}
                y={pos.y.toFixed(2)}
                textAnchor="middle"
                dominantBaseline="middle"
                fontSize="14.5"
                fontWeight="600"
                fill="var(--txt2)"
                fillOpacity="0.75"
                className={runId > 0 ? "qc-lbl-flash" : undefined}
                style={runId > 0 ? { animationDelay: `${i * 80}ms` } : undefined}
              >
                {s}
              </text>
            ))}
          </g>
        </g>

        {/* The reading face: lit arc and needle, only while a run exists. */}
        <g style={{ opacity: atRest ? 0 : 1, transition: "opacity 300ms var(--ease-out)" }}>
          <path
            d={arcPath}
            fill="none"
            stroke="url(#qcDialFill)"
            strokeWidth={STROKE}
            strokeLinecap="butt"
            style={{
              strokeDasharray: arcLen,
              strokeDashoffset: arcLen * (1 - frac),
              transition: "stroke-dashoffset 170ms cubic-bezier(0.22, 1, 0.36, 1)",
            }}
          />

          <g
            style={{
              transform: `rotate(${needleDeg}deg)`,
              transformBox: "view-box",
              transformOrigin: `${C}px ${C}px`,
              transition: "transform 170ms cubic-bezier(0.22, 1, 0.36, 1), opacity 350ms ease",
            }}
          >
            <path d={needlePath} fill="url(#qcDialNeedle)" />
          </g>
        </g>
      </svg>

      {/* The centre: GO at 62% of the face, then the reading in the opening. */}
      <div className="pointer-events-none absolute inset-0">
        {atRest ? (
          <span
            className="pointer-events-none absolute left-1/2 top-1/2 size-[62%] -translate-x-1/2 -translate-y-1/2 rounded-full"
            aria-hidden
          >
            <span className="qc-go-halo absolute inset-0 rounded-full border border-[var(--brand-line)]" />
          </span>
        ) : null}
        <button
          type="button"
          onClick={onStart}
          disabled={running}
          aria-label={phase === "done" ? t("startAgain") : t("startTest")}
          title={phase === "done" ? t("startAgain") : undefined}
          className={cn(
            "absolute left-1/2 top-1/2 z-10 grid size-[62%] -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border transition-[opacity,border-color,transform,background-color] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]",
            "border-[var(--line-strong)] bg-[var(--surface-2)] shadow-[inset_0_1px_0_rgb(255_255_255/0.10)]",
            "hover:scale-[1.015] hover:border-[var(--brand-line)] hover:bg-[var(--surface-3)] active:scale-[0.985] [-webkit-tap-highlight-color:transparent]",
            atRest ? "pointer-events-auto opacity-100" : "pointer-events-none opacity-0",
          )}
        >
          <span className="text-[clamp(22px,3.4vh,28px)] font-bold tracking-[0.06em] text-txt">GO</span>
        </button>

        <div className="absolute left-1/2 top-[calc(50%+26%)] w-full -translate-x-1/2 -translate-y-1/2">
          <div
            className={cn(
              "flex flex-col items-center transition-[opacity,transform] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]",
              atRest ? "translate-y-2 opacity-0" : "translate-y-0 opacity-100",
            )}
          >
            <span className="font-display text-[clamp(24px,4.5vh,32px)] font-medium leading-none tabular-nums text-txt tracking-[-0.01em]">
              {display}
            </span>
            <span className="mt-1.5 flex items-center gap-1.5">
              <Icon className="size-3.5 text-brand-strong" strokeWidth={1.9} aria-hidden />
              <span className="text-[11.5px] text-txt2">{unit}</span>
            </span>
          </div>
        </div>
      </div>
    </div>
  )
}
