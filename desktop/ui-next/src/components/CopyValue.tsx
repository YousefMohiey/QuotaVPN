import { useState, type MouseEvent, type ReactNode } from "react"
import { Check, Copy } from "@/components/icons"
import { copyText } from "@/lib/clipboard"
import { useI18n } from "@/lib/i18n"
import { cn } from "@/lib/utils"

/**
 * One copy interaction for the whole app: the value itself is the target, a
 * quiet surface lifts on hover, and the value and glyph turn green with a
 * popping check for a moment after the click. `iconOnly` keeps the same
 * feedback for the tight rows where only the glyph fits.
 */
export function CopyValue({
  value,
  display,
  label,
  className,
  valueClassName,
  iconOnly = false,
  multiline = false,
  dir = "auto",
  stopPropagation = false,
  onError,
}: {
  value: string
  display?: ReactNode
  label?: string
  className?: string
  valueClassName?: string
  iconOnly?: boolean
  multiline?: boolean
  dir?: "auto" | "ltr"
  stopPropagation?: boolean
  onError?: (label: string) => void
}) {
  const { t } = useI18n()
  const [copied, setCopied] = useState(false)

  if (!value) return null

  const aria = label ?? `${t("copy")} ${value}`
  const take = async (e: MouseEvent<HTMLButtonElement>) => {
    if (stopPropagation) e.stopPropagation()
    if (!(await copyText(value))) {
      onError?.(label ?? value)
      return
    }
    setCopied(true)
    window.setTimeout(() => setCopied(false), 1400)
  }

  if (iconOnly) {
    return (
      <button
        type="button"
        onClick={(e) => void take(e)}
        aria-label={aria}
        title={copied ? t("copied") : t("copy")}
        className={cn(
          "press grid size-6 shrink-0 place-items-center rounded-md text-txt3 transition-colors duration-200 hover:bg-[var(--surface-2)] hover:text-brand-strong focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[var(--brand-line)]",
          copied && "bg-[var(--green-bg)] text-[var(--green)] hover:bg-[var(--green-bg)] hover:text-[var(--green)]",
          className,
        )}
      >
        {copied ? (
          <Check className="net-check-in size-3.5 text-[var(--green)]" aria-hidden />
        ) : (
          <Copy className="size-3.5" aria-hidden />
        )}
      </button>
    )
  }

  return (
    <button
      type="button"
      onClick={(e) => void take(e)}
      aria-label={aria}
      title={copied ? t("copied") : t("copy")}
      className={cn(
        "press group -mx-1 inline-flex min-w-0 max-w-full items-center gap-1 rounded-md px-1 py-0.5 text-start transition-colors duration-200 hover:bg-[var(--surface-2)] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[var(--brand-line)]",
        multiline ? "w-full items-start" : "",
        copied && "bg-[var(--green-bg)] hover:bg-[var(--green-bg)]",
        className,
      )}
    >
      <span
        className={cn(
          "min-w-0 transition-colors duration-200",
          multiline ? "flex-1 whitespace-normal break-all" : "truncate",
          copied ? "text-[var(--green)]" : "group-hover:text-txt",
          valueClassName,
        )}
        dir={dir}
      >
        {display ?? value}
      </span>
      <span
        className={cn(
          "grid size-3.5 shrink-0 place-items-center transition-colors duration-200",
          multiline ? "mt-0.5" : "",
          copied ? "text-[var(--green)]" : "text-txt3 group-hover:text-brand-strong",
        )}
        aria-hidden
      >
        {copied ? <Check className="net-check-in size-3.5" /> : <Copy className="size-3.5" />}
      </span>
    </button>
  )
}
