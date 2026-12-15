import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { getCurrentWindow } from "@tauri-apps/api/window"
import { isTauri } from "@/lib/ipc"
import { useI18n } from "@/lib/i18n"
import { AnimatePresence, motion, useReducedMotion, type Variants } from "motion/react"
import { Sidebar, type Tab } from "@/components/Sidebar"
import { WindowControls } from "@/components/WindowControls"
import { QuotaToast } from "@/components/QuotaToast"
import { closeTopOverlay } from "@/lib/navStack"
import { Home } from "@/screens/Home"
import { Speed } from "@/screens/Speed"
import { Network } from "@/screens/Network"
import { Spaces } from "@/screens/Spaces"
import { Voice } from "@/screens/Voice"
import { SpeedHistory } from "@/screens/SpeedHistory"
import { SpeedResult } from "@/screens/SpeedResult"
import { Settings } from "@/screens/Settings"
import { Apps } from "@/screens/Apps"

const EASE_OUT = [0.4, 0, 0.2, 1] as const
const TABS: Tab[] = ["home", "voice", "network", "spaces", "speed", "history", "result", "apps", "settings"]
/** Where each place sits in the rail; the page slide follows the same order. */
const TAB_ORDER: Record<Tab, number> = {
  home: 0,
  voice: 1,
  apps: 1.5,
  network: 2,
  spaces: 3,
  speed: 4,
  history: 5,
  result: 5.5,
  settings: 6,
}

export default function App() {
  const { t } = useI18n()
  // The hash is the router: #speed, #settings, #apps. Small, but it
  // makes each screen linkable and lets the preview harness open one cold.
  const [tab, setTab] = useState<Tab>(() => {
    const h = (typeof location !== "undefined" ? location.hash.slice(1) : "") as Tab
    return TABS.includes(h) ? h : "home"
  })
  // +1 when the move goes down the rail, -1 when it comes back up.
  const [dir, setDir] = useState(1)
  const calm = useReducedMotion()
  // The stored run opened in the result view, if any.
  const [resultAt, setResultAt] = useState<number | null>(null)
  const tabRef = useRef(tab)
  tabRef.current = tab
  const lastPop = useRef(0)

  // Every move becomes a real history entry, so the shell's own back and
  // forward (mouse buttons, keyboard) walk the app instead of doing nothing.
  const go = (t: Tab) => {
    const from = tabRef.current
    if (t === from) return
    setDir(TAB_ORDER[t] >= TAB_ORDER[from] ? 1 : -1)
    const steps = trail.current
    ahead.current = []
    steps.push(t)
    if (steps.length > 40) steps.splice(0, steps.length - 40)
    setTab(t)
    try {
      history.replaceState(null, "", "#" + t)
    } catch {
      /* file:// */
    }
  }

  // Back means the screen you came from, and exactly one step of it. Walking
  // webview history landed two screens away because the shell keeps its own
  // entries alongside the browser's; this stack is the truth the buttons read.
  const trail = useRef<Tab[]>([tabRef.current])
  const ahead = useRef<Tab[]>([])
  /** Back unwinds one thing: an open overlay first, then one page. */
  const back = useCallback(() => {
    if (closeTopOverlay()) return
    const steps = trail.current
    if (steps.length > 1) {
      ahead.current.push(tabRef.current)
      steps.pop()
      const prev = steps[steps.length - 1]
      setDir(-1)
      setTab(prev)
      try {
        history.replaceState(null, "", "#" + prev)
      } catch {
        /* file:// */
      }
      return
    }
    if (tabRef.current !== "home") {
      setDir(-1)
      setTab("home")
      try {
        history.replaceState(null, "", "#home")
      } catch {
        /* file:// */
      }
    }
  }, [])

  /** Forward walks back up the trail that back walked down. */
  const forward = useCallback(() => {
    const next = ahead.current.pop()
    if (!next) return
    trail.current.push(next)
    setDir(1)
    setTab(next)
    try {
      history.replaceState(null, "", "#" + next)
    } catch {
      /* file:// */
    }
  }, [])

  const backRef = useRef(back)
  backRef.current = back
  const forwardRef = useRef(forward)
  forwardRef.current = forward

  const openResult = (at: number) => {
    setResultAt(at)
    go("result")
  }

  // Drag from anywhere: the window moves from any non-interactive surface,
  // so no title strip or edge grab is needed. Buttons, fields, dialogs and
  // scrollbar gutters keep their own gestures.
  useEffect(() => {
    if (!isTauri()) return
    // The window is undecorated, so the caption strip keeps the title-bar
    // gestures: a double press in the top strip toggles maximize. The click
    // count rides on mousedown as e.detail, the signal Tauri's own drag
    // regions use (a dblclick event never arrives once the OS takes the
    // pointer for the move loop).
    const onDown = (e: MouseEvent) => {
      if (e.button !== 0) return
      const el = e.target as HTMLElement | null
      if (!el) return
      if (el.closest('button, a, input, textarea, select, [role="button"], [role="dialog"], [data-slot="dialog-overlay"], [data-no-drag], [contenteditable="true"]')) return
      // A press on a scrollbar must scroll, not move the window.
      const r = el.getBoundingClientRect()
      if (el.scrollHeight > el.clientHeight && e.clientX >= r.left + el.clientWidth - 18) return
      if (el.scrollWidth > el.clientWidth && e.clientY >= r.top + el.clientHeight - 18) return
      if (e.detail === 2 && e.clientY < 64) {
        void getCurrentWindow().toggleMaximize().catch(() => {})
        return
      }
      void getCurrentWindow().startDragging().catch(() => {})
    }
    window.addEventListener("mousedown", onDown)
    return () => window.removeEventListener("mousedown", onDown)
  }, [])

  // The first entry carries the hash too, so a back from anywhere lands on a
  // named screen instead of a blank one.
  useEffect(() => {
    try {
      history.replaceState(null, "", "#" + tabRef.current)
    } catch {
      /* file:// */
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Back/forward, the mouse's own back and forward buttons, and the number
  // row all move the shell. The hash is the source of truth, so anything the
  // shell itself navigates lands in the same place.
  useEffect(() => {
    const KEYS: Record<string, Tab> = {
      "1": "home",
      "2": "voice",
      "3": "speed",
      "6": "network",
      "7": "spaces",
      "4": "history",
      "5": "settings",
    }
    const onPop = () => {
      lastPop.current = Date.now()
      const h = location.hash.slice(1) as Tab
      const next = TABS.includes(h) ? h : "home"
      setDir(TAB_ORDER[next] >= TAB_ORDER[tabRef.current] ? 1 : -1)
      setTab(next)
    }
    const onKey = (e: KeyboardEvent) => {
      // Back keys walk the same stack as the back controls.
      const typing = (e.target instanceof HTMLElement) && !!e.target.closest('input, textarea, select, [contenteditable="true"]')
      if (e.altKey && e.key === "ArrowLeft") { e.preventDefault(); backRef.current(); return }
      if (e.altKey && e.key === "ArrowRight") { e.preventDefault(); forwardRef.current(); return }
      if (!typing && e.key === "Escape") { if (closeTopOverlay()) e.preventDefault(); return }
      if (e.ctrlKey || e.metaKey || e.altKey) return
      const el = e.target instanceof HTMLElement ? e.target : null
      if (el && el.closest('input, textarea, select, [contenteditable="true"], [role="dialog"]')) return
      const hit = KEYS[e.key]
      if (!hit) return
      e.preventDefault()
      go(hit)
    }
    const onAux = (e: MouseEvent) => {
      if (e.button !== 3 && e.button !== 4) return
      e.preventDefault()
      const back = e.button === 3
      const seen = lastPop.current
      // If the shell moved on this press by itself, let it stand; otherwise
      // walk our own entries a beat later.
      window.setTimeout(() => {
        if (lastPop.current !== seen) return
        try {
          if (back) backRef.current()
          else forwardRef.current()
        } catch {
          /* file:// */
        }
      }, 70)
    }
    window.addEventListener("popstate", onPop)
    window.addEventListener("keydown", onKey)
    window.addEventListener("mousedown", onAux)
    return () => {
      window.removeEventListener("popstate", onPop)
      window.removeEventListener("keydown", onKey)
      window.removeEventListener("mousedown", onAux)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const pageVariants: Variants = useMemo(
    () =>
      calm
        ? {
            enter: { opacity: 0 },
            center: { opacity: 1 },
            exit: { opacity: 0 },
          }
        : {
            enter: (d: number) => ({ opacity: 0, x: d * 24, scale: 0.99 }),
            center: { opacity: 1, x: 0, scale: 1 },
            exit: (d: number) => ({
              opacity: 0,
              x: d * -16,
              scale: 0.995,
              transition: { duration: 0.2, ease: EASE_OUT },
            }),
          },
    [calm],
  )

  return (
    <>
      {/* flat black base with grain; no ambient gradient */}
      <div className="scene" aria-hidden />
      <a
        href="#content"
        className="skip-link"
        onClick={(e) => {
          e.preventDefault()
          document.getElementById("content")?.focus()
        }}
      >
        {t("skipToContent")}
      </a>
      <WindowControls />
      <div className="relative z-10 flex h-full">
        <Sidebar tab={tab} onTab={go} />
        <main
          id="content"
          tabIndex={-1}
          className="min-w-0 flex-1 overflow-y-auto overflow-x-hidden scroll-pb-6 focus:outline-none"
        >
          {/* Omen rides here, outside the page-slide animation, as ONE image
              with its own real transparency: no cover cropping, no mask
              ramp, no filter, no overlay. Nothing left that can band, seam,
              or edge. Fully transparent anywhere else. */}
          {/* the caption strip: pt-14 below keeps the window buttons in clear
              space, and this soft fade hides content that scrolls up behind
              them, so they are never in the way of a page */}
          <div
            aria-hidden
            className="pointer-events-none sticky top-0 z-20 -mb-12 h-12 bg-[var(--bg)]"
          />
          <div className="relative mx-auto h-full w-full max-w-[1120px] px-6 pb-6 pt-12">
            <AnimatePresence mode="popLayout" initial={false} custom={dir}>
              <motion.div
                key={tab}
                custom={dir}
                className="h-full"
                variants={pageVariants}
                initial="enter"
                animate="center"
                exit="exit"
                transition={{ duration: calm ? 0.12 : 0.3, ease: EASE_OUT }}
              >
                {tab === "home" && <Home onOpenApps={() => go("apps")} />}
                {tab === "speed" && <Speed />}
                {tab === "network" && <Network />}
                {tab === "spaces" && <Spaces />}
                {tab === "voice" && <Voice />}
                {tab === "history" && <SpeedHistory onOpenResult={openResult} onOpenSpeed={() => go("speed")} />}
                {tab === "result" && <SpeedResult runAt={resultAt} onBack={back} />}
                {tab === "settings" && <Settings onHome={() => go("home")} />}
                {tab === "apps" && <Apps onBack={back} />}
              </motion.div>
            </AnimatePresence>
          </div>
        </main>
        <QuotaToast />
      </div>
    </>
  )
}
