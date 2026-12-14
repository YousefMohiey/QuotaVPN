import { useEffect, useState } from "react"
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog"
import { ShieldCheck } from "@/components/icons"
import { useI18n } from "@/lib/i18n"
import { useApp } from "@/state/app"
import { pushCloser } from "@/lib/navStack"

/**
 * One dialog for both card paths: adding a card on a fresh PC from the qv1
 * line the provider sent, and replacing the management credential of a card
 * that is already here. The secret is sealed to this Windows user by the
 * backend and never shown again.
 */
export function CardDialog({
  open,
  onOpenChange,
  mode,
  cardId,
  onSaved,
}: {
  open: boolean
  onOpenChange: (o: boolean) => void
  mode: "add" | "repair"
  cardId?: string
  onSaved?: () => void | Promise<void>
}) {
  const { t } = useI18n()
  const { importCard, repairCard } = useApp()
  const [text, setText] = useState("")
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState("")

  useEffect(() => {
    if (open) {
      setText("")
      setErr("")
      setBusy(false)
    }
  }, [open])

  useEffect(() => {
    if (!open) return
    return pushCloser(() => onOpenChange(false))
  }, [open, onOpenChange])

  const submit = async () => {
    const value = text.trim()
    if (!value || busy) return
    if (mode === "repair" && !cardId) return
    setBusy(true)
    setErr("")
    try {
      const r =
        mode === "repair" && cardId ? await repairCard(cardId, value) : await importCard(value)
      if (!r.ok) {
        setErr(r.msg || t("cardSaveFail"))
        return
      }
      await onSaved?.()
      onOpenChange(false)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-[420px] gap-0 overflow-hidden rounded-[var(--r-card)] border-line bg-[var(--popover)] p-0">
        <div className="border-b border-line px-4 pb-4 pt-4">
          <div className="flex items-center gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-full border border-line bg-[var(--surface-2)] text-txt">
              <ShieldCheck className="size-5" aria-hidden />
            </span>
            <div className="min-w-0">
              <DialogTitle className="text-sm font-semibold text-txt">
                {mode === "add" ? t("cardAddTitle") : t("cardRepairTitle")}
              </DialogTitle>
              <p className="mt-0.5 text-xs text-txt2">
                {mode === "add" ? t("cardAddSub") : t("cardRepairSub")}
              </p>
            </div>
          </div>
        </div>
        <div className="flex flex-col gap-3 p-4">
          <textarea
            autoFocus
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) void submit()
            }}
            rows={3}
            spellCheck={false}
            placeholder={t("cardPastePlaceholder")}
            aria-label={mode === "add" ? t("cardAddTitle") : t("cardRepairTitle")}
            className="min-h-[84px] w-full resize-none rounded-xl border border-line bg-[var(--surface-2)] p-3 font-mono text-xs leading-relaxed text-txt outline-none placeholder:text-txt3 focus-visible:border-[var(--brand-line)] focus-visible:ring-[3px] focus-visible:ring-[var(--brand-line)]"
          />
          {err ? (
            <p className="text-xs leading-snug text-[var(--red)]" role="alert">
              {err}
            </p>
          ) : null}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void submit()}
              disabled={busy || !text.trim()}
              className="press flex h-10 flex-1 items-center justify-center rounded-xl bg-[var(--brand)] px-4 text-sm font-medium text-[var(--on-brand)] transition-[filter] hover:brightness-110 disabled:cursor-default disabled:opacity-60"
            >
              {busy
                ? t("cardSaving")
                : mode === "add"
                  ? t("cardAddConfirm")
                  : t("cardRepairConfirm")}
            </button>
            <button
              type="button"
              onClick={() => onOpenChange(false)}
              disabled={busy}
              className="press flex h-10 items-center justify-center rounded-xl border border-line bg-transparent px-4 text-sm text-txt2 transition-colors hover:border-[var(--brand-line)]"
            >
              {t("cancel")}
            </button>
          </div>
          <p className="text-xs leading-snug text-txt3">{t("cardPasteHint")}</p>
        </div>
      </DialogContent>
    </Dialog>
  )
}
