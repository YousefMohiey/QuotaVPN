import { useEffect, useRef, useState } from "react"
import { AnimatePresence, motion, useReducedMotion } from "motion/react"
import { Activity, ArrowDown, ArrowUp, Check, ChevronDown, Cloud, Copy, Gauge, Gamepad2, Loader2, RefreshCw, Server, Tv, Video, Wifi } from "@/components/icons"
import { PickerDialog } from "@/components/PickerDialog"
import { SpeedDial } from "@/components/SpeedDial"
import { useApp } from "@/state/app"
import { useI18n, type StrKey } from "@/lib/i18n"
import { copyText } from "@/lib/clipboard"
import { measureDownload, measurePing, measureUpload } from "@/lib/speedtest"
import { CLOUDFLARE, loadPool, pickFastest, type SpeedServer } from "@/lib/speedservers"
import { isTauri, netInfo, onSpeedPhase, onSpeedResult, onSpeedTick, speedDown, speedLatency, speedUp, speedtestCli, speedtestCliReady, type CliSpeed, speedCancel } from "@/lib/ipc"
import { cn } from "@/lib/utils"

const PING_PROBES = 8
const PHASE_SECONDS = 9
const BARS_MEMORY = 96

/** Mean absolute delta between consecutive samples: the same jitter reading
 *  the browser-side measurer reports, for the backend path. */
const meanAbsDelta = (xs: number[]): number =>
  xs.length < 2 ? 0 : xs.slice(1).reduce((a, v, i) => a + Math.abs(v - xs[i]), 0) / (xs.length - 1)

/** "we · Giza" for the server the official client picked. */
const cliLabel = (c: CliSpeed): string =>
  [c.server_name, c.server_location].filter(Boolean).join(" · ").trim()

/** One number for every place the page states a reading. */
const fmt = (v: number, unit: "Mbps" | "ms"): string =>
  unit === "ms" ? String(Math.round(v)) : v.toFixed(1)

type Phase = "idle" | "ping" | "download" | "upload" | "done"
type Result = { ping: number | null; jitter: number | null; down: number | null; up: number | null }
export type Run = { at: number; ping: number | null; jitter: number | null; down: number | null; up: number | null; target: string }
/** A history page is only useful if it keeps more than a handful, so the
    store holds a long list (the old inline strip capped it at 3). */
const HISTORY_MAX = 100
type NetInfo = { ip: string; isp: string; place: string }

const EMPTY: Result = { ping: null, jitter: null, down: null, up: null }

export function loadHistory(): Run[] {
  try {
    const raw = localStorage.getItem("qc-speed-history")
    const arr = raw ? (JSON.parse(raw) as Array<Partial<Run>>) : []
    if (!Array.isArray(arr)) return []
    return arr
      .filter((h) => h && typeof h === "object")
      .map((h) => ({
        at: typeof h.at === "number" ? h.at : Date.now(),
        ping: typeof h.ping === "number" ? h.ping : null,
        jitter: typeof h.jitter === "number" ? h.jitter : null,
        down: typeof h.down === "number" ? h.down : null,
        up: typeof h.up === "number" ? h.up : null,
        target: typeof h.target === "string" ? h.target : "",
      }))
      .slice(0, HISTORY_MAX)
  } catch {
    return []
  }
}

/** Where a run measures against. Cloudflare's speed endpoints are the public
    reference (that is the site's own API, CORS-open); the QuotaVPN server
    option measures the card's own path through the tunnel. */
export type TestServer = "cloudflare" | "own"

export type RunUrls = {
  ping: string
  down: (bytes: number) => string
  up: string
}

/** Exit IP plus provider for the speed page. Both services are HTTPS and
    CORS-open; with the tunnel up this reports the server's address, which is
    what a speed test should show. Failure just means no provider line. */
async function resolveNetInfo(signal: AbortSignal): Promise<NetInfo | null> {
  // In the app the backend resolves this first: the webview is at the mercy
  // of whatever the host network or a policy does to these JSON APIs, the
  // Rust client is not. Whatever it returns wins; otherwise fall through to
  // the browser chain so the preview still shows something real.
  if (isTauri()) {
    try {
      const r = await netInfo()
      if (r && r.ip) return r
    } catch {
      /* keep going */
    }
  }
  const timeout = AbortSignal.timeout(8000)
  try {
    const r = await fetch("https://ipwho.is/", { signal: timeout, cache: "no-store" })
    if (r.ok) {
      const d = await r.json()
      if (d && d.success !== false && typeof d.ip === "string" && d.ip) {
        const isp = String(d.connection?.isp || d.connection?.org || "")
        const place = [d.city, d.country].filter(Boolean).join(", ")
        return { ip: d.ip, isp, place }
      }
    }
  } catch {
    /* try the next one */
  }
  try {
    const r = await fetch("https://ipapi.co/json/", { signal: timeout, cache: "no-store" })
    if (r.ok) {
      const d = await r.json()
      if (d && typeof d.ip === "string" && d.ip) {
        return {
          ip: d.ip,
          isp: String(d.org || ""),
          place: [d.city, d.country_name].filter(Boolean).join(", "),
        }
      }
    }
  } catch {
    /* no provider line then */
  }
  if (signal.aborted) return null
  return null
}

export function saveHistory(runs: Run[]) {
  try {
    localStorage.setItem("qc-speed-history", JSON.stringify(runs.slice(0, HISTORY_MAX)))
  } catch {
    /* private mode: history just does not stick */
  }
}

export function Speed() {
  const { t } = useI18n()
  const calm = useReducedMotion()
  const { card, hardRefresh, refreshing } = useApp()

  const [phase, setPhase] = useState<Phase>("idle")
  const [value, setValue] = useState(0)
  const [unit, setUnit] = useState<"Mbps" | "ms">("Mbps")
  // The peak is state, not a ref: a ref written after the render that ends
  // the run never redraws, which left the finished panel showing "-".
  const [peakSnap, setPeakSnap] = useState<{ v: number; u: "Mbps" | "ms" } | null>(null)
  const [samples, setSamples] = useState<number[]>([])
  const [result, setResult] = useState<Result>(EMPTY)
  const [hint, setHint] = useState("")
  const [history, setHistory] = useState<Run[]>(() => loadHistory())
  const [netInfo, setNetInfo] = useState<NetInfo | null>(null)
  const [copied, setCopied] = useState<"host" | "ip" | null>(null)
  const [pool, setPool] = useState<SpeedServer[]>([CLOUDFLARE])
  const [picked, setPicked] = useState<SpeedServer | null>(null)
  // True while the server list is loading and the nearest one is being found,
  // so the panel can say so instead of showing Cloudflare as if it were the
  // answer. Also gates the official client: it is fetched once at arrival,
  // never in the middle of a run.
  const [picking, setPicking] = useState(true)
  const [cliReady, setCliReady] = useState(false)
  const [pickOpen, setPickOpen] = useState(false)
  // Bumped whenever a run starts: the dial replays its entry animation off
  // this, so the scale flushes white in sequence every time.
  const [runId, setRunId] = useState(0)
  // Which measurement the graph belongs to, so the line keeps its colour
  // after the run ends (green upload, amber ping, blue download).
  const [lastKind, setLastKind] = useState<"ping" | "down" | "up">("down")

  const abort = useRef<AbortController | null>(null)
  // Which run owns this screen. A run that a stop or a newer run replaced must
  // not write a reading, otherwise the next test shows the previous one's
  // numbers, which is what "wrong speeds" looked like.
  const runSeq = useRef(0)
  // The one gate every write passes through. Set false by a stop, by a newer
  // run, and when the screen unmounts.
  const liveRef = useRef(false)
  // The figure the dial shows. Raw samples swing by tens of Mbps between
  // reads, which read as the number going crazy; this eases toward each one.
  const smooth = useRef<number | null>(null)
  const gate = useRef(0)
  const failNote = useRef("")
  // The samples array mirrored in a ref, so a phase can snapshot its own
  // shape the moment it finalizes. After the run, the graph shows the
  // headline result's shape (download), not whatever phase ran last.
  const samplesRef = useRef<number[]>([])
  const pingSnap = useRef<number[]>([])
  const downSnap = useRef<number[]>([])
  const upSnap = useRef<number[]>([])
  const clearSamples = () => {
    samplesRef.current = []
    smooth.current = null
    setSamples([])
  }

  const running = phase === "ping" || phase === "download" || phase === "upload"

  // Which server the run goes to. Loaded on arrival and picked by round trip,
  // like a speed test does, so the reading uses the nearest host instead of a
  // fixed one; Cloudflare stays in the pool as the always-available entry.
  useEffect(() => {
    const ctl = new AbortController()
    void loadPool(ctl.signal)
      .then(async (pool) => {
        if (ctl.signal.aborted) return
        setPool(pool)
        const best = await pickFastest(pool, ctl.signal)
        if (!ctl.signal.aborted) setPicked(best)
      })
      .catch(() => {
        /* the Cloudflare entry is always a valid answer */
      })
      .finally(() => {
        if (!ctl.signal.aborted) setPicking(false)
      })
    return () => ctl.abort()
  }, [])

  // Fetch the official client once, in the background, so pressing Start never
  // waits on a download. If it never arrives, Start runs the built-in
  // measurement instead.
  useEffect(() => {
    let alive = true
    if (!isTauri()) return
    void speedtestCliReady()
      .then((ok) => {
        if (alive) setCliReady(ok)
      })
      .catch(() => {
        if (alive) setCliReady(false)
      })
    return () => {
      alive = false
    }
  }, [])

  // The exit address, resolved on arrival so the facts are on screen before a
  // run, not only after one. A failed lookup gets one quiet retry: the first
  // request after launch can race the network stack coming up.
  useEffect(() => {
    const ctl = new AbortController()
    let retry: number | undefined
    const look = (first: boolean) =>
      void resolveNetInfo(ctl.signal).then((info) => {
        if (ctl.signal.aborted) return
        if (info) setNetInfo(info)
        else if (first) retry = window.setTimeout(() => look(false), 4000)
      })
    look(true)
    return () => {
      ctl.abort()
      if (retry) window.clearTimeout(retry)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [card?.uuid])

  useEffect(() => {
    setResult(EMPTY)
    setValue(0)
    clearSamples()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [card?.uuid])

  useEffect(() => () => abort.current?.abort(), [])

  const push = (v: number, force = false) => {
    if (!liveRef.current) return
    const now = performance.now()
    if (!force && now - gate.current < 90) return
    gate.current = now
    smooth.current =
      force || smooth.current === null ? v : smooth.current * 0.6 + v * 0.4
    setValue(smooth.current)
    const next = [...samplesRef.current.slice(-(BARS_MEMORY - 1)), v]
    samplesRef.current = next
    setSamples(next)
  }

  const runPing = async (srv: SpeedServer, signal: AbortSignal) => {
    setPhase("ping")
    setUnit("ms")
    setValue(0)
    clearSamples()
    setHint(t("pingHint"))
    try {
      if (isTauri()) {
        const ms = await speedLatency(srv.ping, PING_PROBES)
        if (!ms.length) throw new Error("no probes")
        for (const v of ms) push(v)
        const ping = Math.min(...ms)
        const jitter = meanAbsDelta(ms)
        if (liveRef.current) setResult((prev) => ({ ...prev, ping, jitter }))
        push(ping, true)
        setValue(ping)
        pingSnap.current = samplesRef.current.slice()
        if (liveRef.current) setPeakSnap({ v: Math.max(0, ...samplesRef.current), u: "ms" })
        return { ping, jitter }
      }
      const r = await measurePing("net", PING_PROBES, {
        signal,
        pingUrl: srv.ping,
        onPing: (ms) => push(ms),
      })
      if (liveRef.current) setResult((prev) => ({ ...prev, ping: r.ping, jitter: r.jitter }))
      push(r.ping)
      setValue(r.ping)
      pingSnap.current = samplesRef.current.slice()
      if (liveRef.current) setPeakSnap({ v: Math.max(0, ...samplesRef.current), u: "ms" })
      return r
    } catch {
      if (!signal.aborted) setHint(t("noReply"))
      return null
    }
  }

  const runThroughput = async (direction: "down" | "up", srv: SpeedServer, signal: AbortSignal) => {
    setPhase(direction === "down" ? "download" : "upload")
    setUnit("Mbps")
    setValue(0)
    clearSamples()
    setHint(direction === "down" ? t("downHint") : t("upHint"))
    try {
      let mbps: number | null
      let reason = ""
      if (isTauri()) {
        // Backend measurement: streams are counted after arrival and upload
        // chunks are timed to the server's ack, which is the difference
        // between a real number and a buffer-inflated one. The live-tick
        // listener is best effort: if it cannot be registered (a refused
        // permission, an older runtime), the phase still measures.
        let off: () => void = () => {}
        try {
          off = await onSpeedTick((v) => {
            if (!signal.aborted) push(v)
          })
        } catch {
          off = () => {}
        }
        try {
          const out =
            direction === "down"
              ? await speedDown(srv.downUrls, PHASE_SECONDS)
              : await speedUp(srv.up, PHASE_SECONDS)
          mbps = out?.mbps ?? null
          if (mbps === null && out?.note) reason = out.note
        } finally {
          try {
            off()
          } catch {
            /* nothing to detach */
          }
        }
      } else {
        const opts = { seconds: PHASE_SECONDS, signal, onTick: (v: number) => push(v) }
        mbps =
          direction === "down"
            ? await measureDownload("net", { ...opts, downUrl: () => srv.downUrls[0] })
            : await measureUpload("net", { ...opts, upUrl: srv.up })
      }
      if (mbps === null) throw new Error(reason || "no throughput")
      if (liveRef.current) setResult((prev) => (direction === "down" ? { ...prev, down: mbps } : { ...prev, up: mbps }))
      push(mbps, true)
      setValue(mbps)
      if (direction === "down") downSnap.current = samplesRef.current.slice()
      else upSnap.current = samplesRef.current.slice()
      if (liveRef.current) setPeakSnap({ v: Math.max(0, ...samplesRef.current), u: "Mbps" })
      return mbps
    } catch (e) {
      if (!signal.aborted) {
        // Tauri rejects with a plain string, so surfacing only Error.message
        // hides exactly the failure that needs seeing. Show whatever came.
        const msg =
          typeof e === "string"
            ? e
            : e instanceof Error
              ? e.message
              : ""
        const why = msg && msg !== "no throughput" ? msg : t("noReply")
        failNote.current = why
        setHint(why)
      }
      return null
    }
  }

  const remember = (r: Result, label: string) => {
    if (r.ping === null && r.down === null && r.up === null) return
    const next = [{ at: Date.now(), ...r, target: label }, ...history].slice(0, HISTORY_MAX)
    setHistory(next)
    try {
      localStorage.setItem("qc-speed-history", JSON.stringify(next))
    } catch {
      /* private mode: history just does not stick */
    }
  }

  const run = async (which: "all" | "ping" | "down" | "up") => {
    if (running) return
    setRunId((n) => n + 1)
    abort.current?.abort()
    if (isTauri()) void speedCancel()
    const gen = ++runSeq.current
    const ctl = new AbortController()
    abort.current = ctl
    const s = ctl.signal
    /** Still the run the screen is waiting for? */
    const live = () => gen === runSeq.current && !s.aborted
    liveRef.current = true
    // A fresh full test starts from nothing: the last run's figures hanging
    // under a spinner is what made a stopped run look like a wrong reading.
    if (which === "all") setResult(EMPTY)
    // The peak belongs to the run that produced it: leaving the last one up
    // made a fresh test look like it had already measured something.
    setPeakSnap(null)
    const acc: Result = { ...result }
    // What the headline will be: ping runs show ms, upload-only runs show
    // up, everything else lands on download. The finished graph follows it.
    setLastKind(which === "ping" ? "ping" : which === "up" ? "up" : "down")
    downSnap.current = []
    upSnap.current = []
    pingSnap.current = []

    // A run always has a server: if the arrival pick has not landed yet (slow
    // network, first second after launch), pick now rather than defaulting.
    let server = picked
    if (!server) {
      server = await pickFastest(pool, s)
      if (s.aborted) return
      setPicked(server)
    }
    const label = server.label

    setNetInfo(null)
    void resolveNetInfo(s).then((info) => {
      if (!s.aborted) setNetInfo(info)
    })

    // The official speedtest.net client runs the whole test itself: its own
    // server selection (which is how the reading ends up comparable to the
    // website's, provider-hosted servers included) and its own timing. It
    // reports live Mbps as it goes, so the bars animate the same way. Anything
    // about it failing, missing, or throwing falls through to the built-in
    // measurer below; nothing here may leave the run stuck.
    if (isTauri() && which === "all" && cliReady) {
      let cli: CliSpeed | null = null
      try {
        setPhase("ping")
        setUnit("ms")
        setValue(0)
        clearSamples()
        setHint(t("pingHint"))
        const offPhase = await onSpeedPhase((p) => {
          if (!live()) return
          if (p === "select") {
            // The client is picking its server: show that instead of a dead
            // screen for the several seconds it takes.
            setPhase("ping")
            setUnit("Mbps")
            setValue(0)
            setHint(t("findingServer"))
            clearSamples()
          } else if (p === "download") {
            setPhase("download")
            setUnit("Mbps")
            setValue(0)
            setHint(t("downHint"))
            clearSamples()
          } else if (p === "upload") {
            downSnap.current = samplesRef.current.slice()
            setPhase("upload")
            setUnit("Mbps")
            setValue(0)
            setHint(t("upHint"))
            clearSamples()
          }
        }).catch(() => () => {})
        const offTick = await onSpeedTick((v) => {
          if (live()) push(v)
        }).catch(() => () => {})
        // Values as each phase finalizes: the ping the moment it is measured,
        // the download the moment its phase ends. Nothing waits for the whole
        // run to finish to become visible.
        const offResult = await onSpeedResult((part) => {
          if (live()) setResult((prev) => ({ ...prev, ...part }))
        }).catch(() => () => {})
        try {
          cli = await speedtestCli()
        } finally {
          offPhase()
          offTick()
          offResult()
        }
      } catch {
        cli = null
      }
      if (!live()) return
      if (cli && (cli.down_mbps !== null || cli.up_mbps !== null)) {
        const next: Result = {
          ping: cli.ping_ms ?? null,
          jitter: cli.jitter_ms ?? null,
          down: cli.down_mbps ?? null,
          up: cli.up_mbps ?? null,
        }
        if (liveRef.current) setResult(next)
        // The provider CLI reports averages and no samples, so this run never
        // passes through the snapshot path above; without this the finished
        // panel showed a dash where the peak belongs.
        if (liveRef.current) setPeakSnap({ v: Math.max(next.down ?? 0, next.up ?? 0), u: "Mbps" })
        remember(next, cliLabel(cli) || label)
        if (cli.server_name) {
          setPicked({
            id: "ookla-cli",
            label: cliLabel(cli),
            detail: [cli.server_country, cli.isp].filter(Boolean).join(" · "),
            host: cli.server_host || "speedtest.net",
            ping: "",
            downUrls: [],
            up: "",
          })
        }
        if (liveRef.current) setPhase("done")
        setValue(next.down ?? next.up ?? 0)
        clearSamples()
        return
      }
      // The client ran but produced nothing usable: fall through to the
      // built-in measurement rather than showing an idle screen.
      setPhase("idle")
    }

    // Each phase reports back here so the history line reflects the run that
    // just happened, not whatever the tiles happened to hold before.
    //
    // If the picked server turns out to answer nothing (a provider host that
    // blocks or drops traffic from wherever the tunnel exits, for example),
    // the run does not end there: it moves down the pool and finishes on
    // Cloudflare, which answers from anywhere. Only a run that produced a
    // throughput is written to the history.
    const candidates: SpeedServer[] = []
    const addCandidate = (srv?: SpeedServer | null) => {
      if (srv && !candidates.some((c) => c.id === srv.id)) candidates.push(srv)
    }
    addCandidate(server)
    // Cloudflare second: if the provider host is unreachable from wherever the
    // network currently exits (a tunnel in another country, a blocked port),
    // this is the one that still answers, so the run ends with real numbers
    // instead of an empty screen.
    addCandidate(CLOUDFLARE)
    for (const srv of pool.slice(0, 4)) addCandidate(srv)

    let used = server
    for (let attempt = 0; attempt < candidates.length && attempt < 3; attempt++) {
      const srv = candidates[attempt]
      used = srv
      if (attempt > 0) {
        clearSamples()
        setValue(0)
      }
      if (which === "all" || which === "ping") {
        const p = await runPing(srv, s)
        if (p) {
          acc.ping = p.ping
          acc.jitter = p.jitter
        }
        if (s.aborted) return
      }
      if (which === "all" || which === "down") {
        const d = await runThroughput("down", srv, s)
        if (d !== null) acc.down = d
        if (s.aborted) return
      }
      if (which === "all" || which === "up") {
        const u = await runThroughput("up", srv, s)
        if (u !== null) acc.up = u
        if (s.aborted) return
      }
      const gotThroughput = acc.down !== null || acc.up !== null
      if (gotThroughput || which !== "all") break
      // Nothing came back: report it and try the next server in the pool.
      if (attempt === 0) setHint(t("srvRetry"))
    }

    if (used.id !== server.id && (acc.down !== null || acc.up !== null)) {
      setPicked(used)
    }
    const gotThroughput = acc.down !== null || acc.up !== null
    setPhase("done")
    if (gotThroughput || which === "ping") {
      // The big readout shows what was just measured. It must not fall back to
      // the ping value on a failed run: that is how "Up 12.2" happened, with
      // the upload dead and the ping number left standing under an Up caption.
      setValue(which === "ping" ? acc.ping ?? 0 : acc.down ?? acc.up ?? 0)
      remember(acc, used.label || label)
    } else {
      setValue(0)
      // Leave the reason on screen: it is the only thing that tells the user
      // (and the next debugging pass) which step died.
      setHint(failNote.current || t("noReply"))
    }
  }

  const stop = () => {
    // Invalidate first, then abort: anything the dead run writes from here on
    // belongs to a test the user already cancelled.
    runSeq.current += 1
    liveRef.current = false
    abort.current?.abort()
    if (isTauri()) void speedCancel()
    setPhase("idle")
    setUnit("Mbps")
    setValue(0)
    setPeakSnap(null)
    setResult(EMPTY)
    clearSamples()
    setHint(t("stopped"))
  }

  // Pull everything this page shows again: the app state (so the card
  // domains are current), the server pool and the exit address.
  const refreshAll = async () => {
    const ctl = new AbortController()
    setPicking(true)
    try {
      await hardRefresh()
      const pool = await loadPool(ctl.signal)
      if (ctl.signal.aborted) return
      setPool(pool)
      const best = await pickFastest(pool, ctl.signal)
      if (!ctl.signal.aborted) setPicked(best)
    } catch {
      /* keep the current list */
    } finally {
      setPicking(false)
    }
    void resolveNetInfo(ctl.signal).then((info) => {
      if (info && !ctl.signal.aborted) setNetInfo(info)
    })
  }

  const shown =
    phase === "done"
      ? lastKind === "up"
        ? upSnap.current
        : lastKind === "ping"
          ? pingSnap.current
          : downSnap.current
      : samples
  const peak = Math.max(0, ...shown)
  // The dial reads throughput only; during ping the needle rests at zero.
  const dialValue = unit === "ms" ? 0 : value
  const dialIcon = phase === "ping" ? Activity : phase === "download" ? ArrowDown : phase === "upload" ? ArrowUp : Gauge
  const phaseLabel =
    phase === "ping" ? t("pingTitle") : phase === "download" ? t("chDown") : phase === "upload" ? t("chUp") : ""
  const BarIcon = dialIcon
  const srv = picked ?? CLOUDFLARE
  const sponsor = srv.label.includes(" · ") ? srv.label.split(" · ")[0].trim() : srv.label
  const hostText = srv.id === "cloudflare" ? "speed.cloudflare.com" : srv.host

  const copyValue = async (kind: "host" | "ip", value: string | null | undefined) => {
    if (!value) return
    if (await copyText(value)) {
      setCopied(kind)
      window.setTimeout(() => setCopied(null), 1400)
    }
  }

  const chooseServer = async (id: string) => {
    if (id === "auto") {
      setPicking(true)
      try {
        const best = await pickFastest(pool, new AbortController().signal)
        setPicked(best)
      } finally {
        setPicking(false)
      }
      return
    }
    const s = pool.find((x) => x.id === id)
    if (s) setPicked(s)
  }

  const pickerItems = [
    { value: "auto", label: t("srvAuto"), sub: t("srvAutoSub") },
    ...pool.map((s) => ({ value: s.id, label: s.label, sub: s.detail })),
  ]

  return (
    <div className="mx-auto flex h-full min-h-0 w-full max-w-[1180px] flex-col gap-3 [@media(max-width:1000px)]:h-auto">
      {/* one surface, the Home language: the dial holds the stage, the four
          readings stand in the rail beside it, and the facts sit in the band */}
      <div className="grid min-h-0 flex-1 grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] overflow-hidden rounded-[var(--r-card)] border border-line bg-[var(--panel)]">
        <section className="flex min-h-0 flex-col items-center justify-center gap-4 px-6 py-6 [@media(max-height:660px)]:gap-2 [@media(max-height:660px)]:py-3">
          <SpeedDial
            display={fmt(value, unit)}
            value={dialValue}
            unit={unit}
            icon={dialIcon}
            phase={phase}
            runId={runId}
            onStart={() => void run("all")}
          />

          {/* the run's own control strip: the dial stays a gauge, and the
              stop sits beside the line that says what is being measured */}
          <div className="flex min-h-[46px] w-full items-center justify-center">
            <AnimatePresence mode="wait" initial={false}>
              {running ? (
                <motion.div
                  key="running"
                  initial={calm ? false : { opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={calm ? { opacity: 0 } : { opacity: 0, y: -4 }}
                  transition={{ duration: calm ? 0 : 0.16, ease: [0.22, 1, 0.36, 1] }}
                  className="relative flex w-full max-w-[500px] items-center gap-3 pb-2"
                >
                  <BarIcon className="size-4 shrink-0 text-brand-strong" strokeWidth={1.8} aria-hidden />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.16em]">
                      <span className="size-1 rounded-full bg-brand-strong motion-safe:animate-pulse" aria-hidden />
                      <span className="text-brand-strong">{t("measuring")}</span>
                      <span className="text-txt3">/</span>
                      <span className="text-txt2">{phaseLabel}</span>
                    </span>
                    <span className="mt-0.5 block truncate text-[11px] leading-snug text-txt2">{hint || t("speedTag")}</span>
                  </span>
                  <button
                    type="button"
                    onClick={stop}
                    aria-label={t("stop")}
                    title={t("stop")}
                    className="press group/stop relative flex h-9 shrink-0 items-center gap-2 overflow-hidden rounded-full border border-[var(--red-line)] bg-[var(--red-bg)] ps-2 pe-3.5 text-xs font-semibold text-[var(--red)] transition-[border-color,background-color] duration-200 hover:border-[var(--red)] hover:bg-[var(--red-bg)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--red-line)]"
                  >
                    <span className="grid size-6 place-items-center rounded-full bg-[var(--red)]/10">
                      <span
                        className="size-2 rounded-[1.5px] bg-[var(--red)] transition-transform duration-200 group-hover/stop:scale-90"
                        aria-hidden
                      />
                    </span>
                    {t("stop")}
                    <span key={phase} className="qc-drain absolute inset-x-0 bottom-0 h-[2px] bg-[var(--red)]/55" aria-hidden />
                  </button>
                  <span aria-hidden className="absolute inset-x-0 bottom-0 h-px bg-line" />
                  {!calm ? (
                    <motion.span
                      aria-hidden
                      className="absolute bottom-0 left-0 h-px w-1/4 bg-gradient-to-r from-transparent via-[var(--brand)] to-transparent"
                      animate={{ x: ["-100%", "500%"] }}
                      transition={{ duration: 2.6, repeat: Infinity, ease: "linear" }}
                    />
                  ) : null}
                </motion.div>
              ) : (
                <motion.div
                  key="idle"
                  initial={calm ? false : { opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={calm ? { opacity: 0 } : { opacity: 0, y: -4 }}
                  transition={{ duration: calm ? 0 : 0.16, ease: [0.22, 1, 0.36, 1] }}
                  className="flex min-w-0 flex-col items-center gap-1 text-center"
                >
                  <span className={cn("truncate font-display text-2xl font-semibold leading-tight tracking-[-0.02em]", "text-txt")}>
                    {phase === "done" ? t("doneLabel") : t("idle")}
                  </span>
                  <span className="max-w-[380px] text-xs leading-snug text-txt2">
                    {phase === "done" ? t("startAgain") : hint || t("speedTag")}
                  </span>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          <div className="grid w-full max-w-[440px] shrink-0 grid-cols-2 overflow-hidden rounded-xl bg-white/[0.03]">
            <span className="flex min-w-0 flex-col items-center gap-0.5 px-2 py-3">
              <span className="truncate text-xs font-medium uppercase tracking-[0.08em] text-txt2">{t("selServer")}</span>
              <span className="w-full truncate text-center text-sm text-txt" dir="auto">
                {picking ? t("findingServer") : srv.label}
              </span>
            </span>
            <span className="flex min-w-0 flex-col items-center gap-0.5 px-2 py-3">
              <span className="truncate text-xs font-medium uppercase tracking-[0.08em] text-txt2">{t("peak")}</span>
              <span className="truncate text-sm tabular-nums text-txt">
                {peakSnap ? `${fmt(peakSnap.v, peakSnap.u)} ${peakSnap.u}` : shown.length > 0 ? `${fmt(peak, unit)} ${unit}` : "-"}
              </span>
            </span>
          </div>
        </section>

        <aside className="flex min-h-0 flex-col border-s border-line bg-[var(--side)] px-4 py-4 [@media(max-height:660px)]:py-3">
          <div className="flex shrink-0 items-center gap-3 pb-3 [@media(max-height:660px)]:pb-2">
            <Gauge className="size-4 shrink-0 text-txt2" strokeWidth={1.7} aria-hidden />
            <span className="min-w-0 flex-1 truncate text-xs font-medium uppercase tracking-[0.1em] [@media(max-width:1100px)]:tracking-[0.06em] text-txt2">
              {t("speedTest")}
            </span>
          </div>

          <div className="flex min-h-0 flex-1 flex-col gap-2">
            <ReadingCard
              icon={Gauge}
              label={t("pingTitle")}
              value={phase === "ping" ? value : result.ping}
              unit={t("ms")}
              wide
              onClick={() => void run("ping")}
              disabled={running}
              live={phase === "ping"}
            />
            <ReadingCard
              icon={Activity}
              label={t("jitter")}
              value={result.jitter}
              unit={t("ms")}
              onClick={() => void run("ping")}
              disabled={running}
            />
            <ReadingCard
              icon={ArrowDown}
              label={t("chDown")}
              value={phase === "download" ? value : result.down}
              unit={t("mbps")}
              wide
              onClick={() => void run("down")}
              disabled={running}
              live={phase === "download"}
            />
            <ReadingCard
              icon={ArrowUp}
              label={t("chUp")}
              value={phase === "upload" ? value : result.up}
              unit={t("mbps")}
              wide
              onClick={() => void run("up")}
              disabled={running}
              live={phase === "upload"}
            />
          </div>
        </aside>
      </div>

      {/* where the run is pointed, who hosts it, what you are on */}
      <section className="grid shrink-0 grid-cols-3 overflow-hidden rounded-[var(--r-card)] border border-line bg-[var(--panel)] [@media(max-width:1100px)]:grid-cols-[1.3fr_1fr_1fr]">
        <div className="group/server relative flex min-w-0 flex-col justify-center gap-2 px-6 py-4 [@media(max-width:1100px)]:px-4 [@media(max-height:660px)]:gap-1 [@media(max-height:660px)]:py-3 transition-colors duration-200 hover:bg-[var(--surface-2)]">
          <button
            type="button"
            onClick={() => setPickOpen(true)}
            disabled={running}
            aria-label={t("pickServer")}
            className="absolute inset-0 z-0 rounded-[var(--r-card)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--brand-line)] disabled:cursor-default"
          />
          <div className="pointer-events-none relative z-0 flex min-w-0 flex-col justify-center gap-2">
            <span className="flex min-w-0 items-center gap-2 text-xs font-medium uppercase tracking-[0.1em] [@media(max-width:1100px)]:tracking-[0.06em] text-txt2">
              <Server
                className="size-4 shrink-0 text-txt3 transition-colors duration-200 group-hover/server:text-brand-strong"
                strokeWidth={1.8}
                aria-hidden
              />
              <span className="truncate transition-colors duration-200 group-hover/server:text-txt">{t("selServer")}</span>
            </span>
            <div className="flex min-w-0 items-center gap-2">
              <span className="flex min-w-0 flex-1 items-center gap-2 text-start text-txt">
                <span className="min-w-0 flex-1 truncate text-sm [@media(max-width:1100px)]:text-xs" dir="auto">
                  {picking ? t("findingServer") : srv.label}
                </span>
                <ChevronDown
                  className="size-5 shrink-0 text-txt2 transition-[color,translate] duration-200 group-hover/server:translate-y-0.5 group-hover/server:text-brand-strong"
                  strokeWidth={2.2}
                  aria-hidden
                />
              </span>
              <button
                type="button"
                onClick={() => void refreshAll()}
                disabled={refreshing}
                aria-label={t("refresh")}
                title={t("refresh")}
                className="press group pointer-events-auto relative z-10 grid size-8 shrink-0 place-items-center rounded-full text-txt3 transition-colors hover:text-brand-strong disabled:cursor-default"
              >
                {refreshing ? (
                  <Loader2 className="size-4 animate-spin" aria-hidden />
                ) : (
                  <RefreshCw className="size-4 transition-transform duration-300 group-hover:rotate-90" aria-hidden />
                )}
              </button>
            </div>
            <span className="truncate text-xs text-txt3 [@media(max-height:660px)]:hidden" dir="auto">{srv.detail || srv.host}</span>
          </div>
        </div>

        <div className="group/host flex min-w-0 flex-col justify-center gap-2 border-s border-line px-6 py-4 [@media(max-width:1100px)]:px-4 [@media(max-height:660px)]:gap-1 [@media(max-height:660px)]:py-3 transition-colors duration-200 hover:bg-[var(--surface-2)]">
          <span className="flex min-w-0 items-center gap-2 text-xs font-medium uppercase tracking-[0.1em] [@media(max-width:1100px)]:tracking-[0.06em] text-txt2">
            <Cloud
              className="size-4 shrink-0 text-txt3 transition-colors duration-200 group-hover/host:text-brand-strong"
              strokeWidth={1.8}
              aria-hidden
            />
            <span className="truncate transition-colors duration-200 group-hover/host:text-txt">{t("hostedBy")}</span>
          </span>
          <span className="truncate text-sm font-medium text-txt [@media(max-width:1100px)]:text-xs" dir="auto">{sponsor}</span>
          <button
            type="button"
            onClick={() => void copyValue("host", hostText)}
            aria-label={`${t("copy")} ${hostText}`}
            title={t("copy")}
            className="press group/hostcopy flex min-w-0 items-center gap-2 text-start text-xs text-txt3 transition-colors hover:text-txt [@media(max-height:660px)]:hidden"
          >
            <span className="truncate" dir="auto">{hostText}</span>
            {copied === "host" ? (
              <Check className="net-check-in size-3.5 shrink-0 text-[var(--green)]" aria-hidden />
            ) : (
              <Copy className="size-3.5 shrink-0 opacity-60 transition-opacity group-hover/hostcopy:opacity-100" aria-hidden />
            )}
          </button>
        </div>

        <div className="group/conn flex min-w-0 flex-col justify-center gap-2 border-s border-line px-6 py-4 [@media(max-width:1100px)]:px-4 [@media(max-height:660px)]:gap-1 [@media(max-height:660px)]:py-3 transition-colors duration-200 hover:bg-[var(--surface-2)]">
          <span className="flex min-w-0 items-center gap-2 text-xs font-medium uppercase tracking-[0.1em] [@media(max-width:1100px)]:tracking-[0.06em] text-txt2">
            <Wifi
              className="size-4 shrink-0 text-txt3 transition-colors duration-200 group-hover/conn:text-brand-strong"
              strokeWidth={1.8}
              aria-hidden
            />
            <span className="truncate transition-colors duration-200 group-hover/conn:text-txt">{t("yourConn")}</span>
          </span>
          <span className="truncate text-sm font-medium text-txt [@media(max-width:1100px)]:text-xs" dir="auto">
            {netInfo ? netInfo.isp || "-" : "-"}
          </span>
          {netInfo?.ip ? (
            <span className="flex min-w-0 items-center gap-2 text-xs text-txt3 [@media(max-height:660px)]:hidden">
              <button
                type="button"
                onClick={() => void copyValue("ip", netInfo.ip)}
                aria-label={`${t("copy")} ${netInfo.ip}`}
                title={t("copy")}
                className="press group/ipcopy flex min-w-0 items-center gap-1 text-txt3 transition-colors hover:text-txt"
              >
                <span className="truncate" dir="auto">{netInfo.ip}</span>
                {copied === "ip" ? (
                  <Check className="net-check-in size-3.5 shrink-0 text-[var(--green)]" aria-hidden />
                ) : (
                  <Copy className="size-3.5 shrink-0 opacity-60 transition-opacity group-hover/ipcopy:opacity-100" aria-hidden />
                )}
              </button>
              {netInfo.place ? (
                <>
                  <span className="shrink-0 text-txt3/50 [@media(max-width:1100px)]:hidden" aria-hidden>·</span>
                  <span className="truncate [@media(max-width:1100px)]:hidden" dir="auto">{netInfo.place}</span>
                </>
              ) : null}
            </span>
          ) : (
            <span className="text-xs text-txt3">-</span>
          )}
        </div>
      </section>

      <p aria-live="polite" className="sr-only">
        {hint}
      </p>

      <PickerDialog
        open={pickOpen}
        onOpenChange={setPickOpen}
        title={t("pickServer")}
        search={t("sheetSearch")}
        items={pickerItems}
        value={picked?.id ?? "auto"}
        onPick={(v) => void chooseServer(v)}
      />
    </div>
  )
}

type Verdict = { icon: typeof Gamepad2; label: string; tone: "ok" | "warn" | "bad"; text: string }

/**
 * Plain language instead of raw numbers: what the line can actually do.
 * Thresholds are the published practical ones - competitive play needs jitter
 * under ~10 ms, 1080p needs ~25 Mbps, 4K wants 50+.
 */
export function buildVerdicts(r: Result, t: (k: StrKey) => string): Verdict[] {
  const { ping, jitter, down } = r
  const out: Verdict[] = []

  if (ping !== null && jitter !== null) {
    if (ping <= 45 && jitter <= 10) out.push({ icon: Gamepad2, label: t("vGaming"), tone: "ok", text: t("vCompReady") })
    else if (ping <= 80 && jitter <= 20) out.push({ icon: Gamepad2, label: t("vGaming"), tone: "warn", text: t("vCasual") })
    else out.push({ icon: Gamepad2, label: t("vGaming"), tone: "bad", text: t("vLag") })
  }

  if (down !== null) {
    if (down >= 50) out.push({ icon: Tv, label: t("vStreaming"), tone: "ok", text: t("v4k") })
    else if (down >= 25) out.push({ icon: Tv, label: t("vStreaming"), tone: "ok", text: t("v1080") })
    else if (down >= 12) out.push({ icon: Tv, label: t("vStreaming"), tone: "warn", text: t("v720") })
    else out.push({ icon: Tv, label: t("vStreaming"), tone: "bad", text: t("vSlow") })
  }

  if (ping !== null && jitter !== null) {
    if (jitter <= 15 && ping <= 80) out.push({ icon: Video, label: t("vCalls"), tone: "ok", text: t("vCallsOk") })
    else out.push({ icon: Video, label: t("vCalls"), tone: "warn", text: t("vCallsBad") })
  }

  return out
}

/** One reading as a small card: the whole card measures that metric alone. */
function ReadingCard({
  icon: Icon,
  label,
  value,
  unit,
  wide,
  onClick,
  disabled,
  live,
}: {
  icon: typeof Gauge
  label: string
  value: number | null
  unit: string
  wide?: boolean
  onClick: () => void
  disabled?: boolean
  live?: boolean
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      title={label}
      className={cn(
        "press group flex min-h-0 min-w-0 flex-1 flex-col justify-center gap-3 rounded-xl px-4 py-4 text-start transition-[background-color,box-shadow] [@media(max-height:660px)]:gap-1.5 [@media(max-height:660px)]:py-2.5",
        live ? "bg-[var(--brand-bg)]" : "bg-white/[0.035]",
        !disabled && !live && "hover:bg-white/[0.055] hover:ring-1 hover:ring-inset hover:ring-[var(--brand-line)]/30",
        disabled && "cursor-default",
      )}
    >
      <span className="flex min-w-0 items-center gap-2">
        <Icon
          className={cn(
            "size-3.5 shrink-0 transition-colors",
            live ? "text-brand-strong" : "text-txt3 group-hover:text-brand-strong",
          )}
          strokeWidth={1.7}
          aria-hidden
        />
        <span className="min-w-0 flex-1 truncate text-xs font-medium uppercase tracking-[0.09em] text-txt2">{label}</span>
        {live ? <span className="net-live-dot size-1.5 shrink-0 rounded-full bg-brand-strong" aria-hidden /> : null}
      </span>
      <span className="flex min-w-0 items-baseline gap-2">
        <span
          className={cn(
            "font-display font-semibold leading-none tabular-nums",
            wide ? "text-3xl [@media(max-height:660px)]:text-2xl" : "text-2xl [@media(max-height:660px)]:text-xl",
            value === null ? "text-txt3" : live ? "text-brand-strong" : "text-txt",
          )}
        >
          {value === null ? "-" : fmt(value, unit === "ms" ? "ms" : "Mbps")}
        </span>
        <span className="text-xs text-txt3">{unit}</span>
      </span>
    </button>
  )
}
