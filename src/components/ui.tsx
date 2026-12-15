import {
  createContext, useCallback, useContext, useEffect, useId, useMemo, useRef, useState,
  type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode,
  type SelectHTMLAttributes, type TextareaHTMLAttributes,
} from 'react'
import { labelStatus } from '../lib/format'
import type { StatusKontrak } from '../lib/types'

export function cx(...parts: (string | false | null | undefined)[]): string {
  return parts.filter(Boolean).join(' ')
}

/* ---------------------------------------------------------------- buttons */

type Variant = 'primary' | 'outline' | 'quiet' | 'danger'

/* The primary button is the one element in the product that carries the full
   brand gradient as a fill — blue into violet, matching the sidebar spine and
   the page-head band. It reads as raised: a lighter top face, a hairline
   highlight inside the top edge, and a coloured bloom underneath. Pressing it
   sinks by one pixel and drops the bloom. Every other button is glass, so the
   call to action is the only saturated thing on the page.
   The stops are literal hexes on purpose: accentStrong and accentDeep are the
   light text tints on dark surfaces, so the button must not borrow them. Every
   stop below keeps white text above 4.6:1. */
const VARIANTS: Record<Variant, string> = {
  primary:
    'border-[#4E7BF2] bg-gradient-to-b from-[#4B78EE] via-[#2F62E4] to-[#5B52D8] text-white ' +
    'shadow-[inset_0_1px_0_rgba(255,255,255,0.28),0_1px_2px_rgba(0,0,0,0.5),0_8px_20px_-8px_rgba(64,104,236,0.8)] ' +
    'hover:from-[#5480F4] hover:via-[#3468E8] hover:to-[#6659E2] hover:shadow-[inset_0_1px_0_rgba(255,255,255,0.3),0_2px_4px_rgba(0,0,0,0.5),0_14px_28px_-10px_rgba(76,114,242,0.9)] ' +
    'active:translate-y-px active:from-[#4270E6] active:to-[#514AC8] ' +
    'active:shadow-[inset_0_1px_3px_rgba(0,0,0,0.45)] ' +
    'disabled:translate-y-0 disabled:border-line disabled:bg-none disabled:bg-disabledBg ' +
    'disabled:text-disabledFg disabled:shadow-none',
  outline:
    'border-white/[0.09] bg-white/[0.035] text-ink backdrop-blur-md ' +
    'shadow-[inset_0_1px_0_rgba(255,255,255,0.07),0_2px_6px_rgba(0,0,0,0.35)] ' +
    'hover:border-white/[0.18] hover:bg-white/[0.075] hover:shadow-[inset_0_1px_0_rgba(255,255,255,0.12),0_10px_22px_-12px_rgba(0,0,0,0.9)] ' +
    'active:translate-y-px active:bg-white/[0.055] active:shadow-none ' +
    'disabled:translate-y-0 disabled:border-lineSoft disabled:bg-transparent disabled:text-faint disabled:shadow-none',
  quiet:
    'border-transparent bg-transparent text-muted hover:bg-white/[0.05] hover:text-ink ' +
    'active:bg-white/[0.075] disabled:bg-transparent disabled:text-faint',
  danger:
    'border-badLine bg-transparent text-bad backdrop-blur-md hover:border-bad hover:bg-badSoft ' +
    'active:translate-y-px active:bg-badSoft active:shadow-none ' +
    'disabled:translate-y-0 disabled:border-lineSoft disabled:text-faint disabled:shadow-none',
}

export function Button({
  variant = 'outline',
  size = 'md',
  className,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: 'sm' | 'md' }) {
  return (
    <button
      type="button"
      {...rest}
      className={cx(
        'inline-flex items-center justify-center gap-1.5 rounded-lg border font-semibold tracking-[-0.005em]',
        'transition-[background-color,border-color,box-shadow,transform,color,background-image] duration-200 ease-settle',
        'min-h-11 px-3.5 text-[13px] disabled:cursor-not-allowed sm:min-h-[38px]',
        size === 'sm' && 'px-2.5 text-[12px] sm:min-h-[32px]',
        VARIANTS[variant],
        className,
      )}
    />
  )
}

/* ----------------------------------------------------------------- fields */

export function Field({
  label, hint, error, htmlFor, children, className,
}: {
  label: string
  hint?: string
  error?: string
  htmlFor: string
  children: ReactNode
  className?: string
}) {
  return (
    <div className={cx('flex flex-col gap-1.5', className)}>
      <label htmlFor={htmlFor} className="text-[12px] font-semibold text-ink">
        {label}
      </label>
      {children}
      {hint && !error && <p className="text-[11.5px] leading-snug text-faint">{hint}</p>}
      {error && (
        <p role="alert" className="text-[11.5px] leading-snug font-medium text-bad">
          {error}
        </p>
      )}
    </div>
  )
}

/* Inputs read as recessed: a hairline border, a faint inner shadow at the top,
   and a ring that appears on focus. The ring is a shadow, not an outline, so it
   never collides with the global focus-visible outline on other controls. */
const INPUT =
  'w-full rounded-lg border border-white/[0.08] bg-[rgba(6,11,20,0.55)] px-3 text-[13px] text-ink ' +
  'placeholder:text-faint backdrop-blur-sm ' +
  'shadow-[inset_0_1px_2px_rgba(0,0,0,0.5)] transition-[border-color,box-shadow,background-color] duration-200 ' +
  'hover:border-white/[0.16] focus:border-accentStrong focus:bg-[rgba(6,11,20,0.7)] ' +
  'focus:shadow-[inset_0_1px_2px_rgba(0,0,0,0.45),0_0_0_3px_rgba(143,184,255,0.20)] ' +
  'focus:outline-none disabled:bg-surface disabled:text-faint disabled:shadow-none ' +
  'min-h-11 sm:min-h-[38px]'

export function Input(props: InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={cx(INPUT, props.className)} />
}

export function Select(props: SelectHTMLAttributes<HTMLSelectElement>) {
  return <select {...props} className={cx(INPUT, 'pr-8', props.className)} />
}

export function Textarea(props: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea {...props} className={cx(INPUT, 'py-2.5 leading-relaxed', props.className)} />
}

/* ------------------------------------------------------------------ marks */

/* Status is a square plus a word inside a tinted chip. Every chip pairs a light
   text tint with its own dark fill so the word stays above 9:1, and the square
   itself stays visible against that fill. */
const STATUS_STYLE: Record<StatusKontrak, { mark: string; chip: string }> = {
  aktif: { mark: 'bg-ok', chip: 'border-okLine bg-okSoft text-okText' },
  'hampir-berakhir': { mark: 'bg-warn', chip: 'border-warnLine bg-warnSoft text-warnText' },
  berakhir: { mark: 'bg-neutralMark', chip: 'border-line bg-chipNeutral text-muted' },
  'akan-datang': { mark: 'bg-accent', chip: 'border-accentLine bg-accentSoft text-accentDeep' },
  'tanpa-tanggal': { mark: 'bg-neutralMark', chip: 'border-line bg-chipNeutral text-muted' },
}

/**
 * Status is a square plus a word inside a tinted chip. The square is a shape
 * cue that survives greyscale, the word carries the meaning, so the mark never
 * depends on colour alone.
 */
export function StatusMark({ status }: { status: StatusKontrak }) {
  const s = STATUS_STYLE[status]
  return (
    <span
      className={cx(
        'inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2 py-[3px] text-[11.5px] font-medium',
        s.chip,
      )}
    >
      <span aria-hidden="true" className={cx('h-[6px] w-[6px] rounded-[1px]', s.mark)} />
      {labelStatus(status)}
    </span>
  )
}

export function SisaNumber({ sisa }: { sisa: number }) {
  if (sisa < 0) {
    return (
      <span className="tnum inline-flex items-baseline gap-1 font-semibold text-bad">
        {sisa}
        <span className="text-[10px] font-medium tracking-wide uppercase">lebih</span>
      </span>
    )
  }
  if (sisa === 0) {
    return <span className="tnum font-semibold text-warn">0</span>
  }
  return <span className="tnum font-medium text-ink">{sisa}</span>
}

/* ----------------------------------------------------------------- dialog */

export function Dialog({
  open, onClose, title, description, children, footer, width = 'md',
}: {
  open: boolean
  onClose: () => void
  title: string
  description?: string
  children: ReactNode
  footer?: ReactNode
  width?: 'sm' | 'md' | 'lg'
}) {
  const panelRef = useRef<HTMLDivElement>(null)
  const restoreRef = useRef<HTMLElement | null>(null)
  const titleId = useId()
  const descId = useId()

  useEffect(() => {
    if (!open) return
    restoreRef.current = document.activeElement as HTMLElement | null
    const panel = panelRef.current
    if (!panel) return

    const focusables = () =>
      Array.from(
        panel.querySelectorAll<HTMLElement>(
          'a[href], button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])',
        ),
      ).filter((el) => el.offsetParent !== null)

    const first = focusables()[0]
    ;(first ?? panel).focus()

    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        e.stopPropagation()
        onClose()
        return
      }
      if (e.key !== 'Tab') return
      const list = focusables()
      if (list.length === 0) return
      const firstEl = list[0]
      const lastEl = list[list.length - 1]
      if (e.shiftKey && document.activeElement === firstEl) {
        e.preventDefault()
        lastEl.focus()
      } else if (!e.shiftKey && document.activeElement === lastEl) {
        e.preventDefault()
        firstEl.focus()
      }
    }

    document.addEventListener('keydown', onKey)
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = prevOverflow
      restoreRef.current?.focus?.()
    }
  }, [open, onClose])

  if (!open) return null

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/70 p-4 backdrop-blur-[3px] sm:items-center">
      <div className="absolute inset-0" aria-hidden="true" onClick={onClose} />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={description ? descId : undefined}
        tabIndex={-1}
        className={cx(
          'glass-deep relative my-auto w-full animate-riseIn rounded-xl2 border border-glassLine shadow-pop',
          width === 'sm' && 'max-w-[400px]',
          width === 'md' && 'max-w-[540px]',
          width === 'lg' && 'max-w-[780px]',
        )}
      >
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-px rounded-t-xl2 bg-gradient-to-r from-transparent via-white/25 to-transparent"
        />
        <div className="flex items-start justify-between gap-4 border-b border-white/[0.07] px-5 py-4">
          <div>
            <h2 id={titleId} className="text-[15.5px] font-semibold tracking-[-0.015em] text-ink">
              {title}
            </h2>
            {description && (
              <p id={descId} className="mt-1 max-w-[46ch] text-[12.5px] leading-relaxed text-muted">
                {description}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup dialog"
            className="-mr-2 -mt-2 grid h-11 w-11 shrink-0 place-items-center rounded-lg text-muted hover:bg-surfaceSoft hover:text-ink"
          >
            <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true" fill="none">
              <path d="M1 1l12 12M13 1L1 13" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
            </svg>
          </button>
        </div>
        <div className="px-5 py-4">{children}</div>
        {footer && (
          <div className="flex flex-wrap justify-end gap-2 rounded-b-xl2 border-t border-lineSoft bg-surfaceSoft px-5 py-3">
            {footer}
          </div>
        )}
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------ toast */

type Toast = { id: number; tone: 'ok' | 'bad'; text: string }
type ToastCtx = { push: (tone: Toast['tone'], text: string) => void }

const ToastContext = createContext<ToastCtx | null>(null)

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<Toast[]>([])
  const seq = useRef(0)

  const push = useCallback((tone: Toast['tone'], text: string) => {
    const id = ++seq.current
    setItems((prev) => [...prev, { id, tone, text }])
    window.setTimeout(() => {
      setItems((prev) => prev.filter((t) => t.id !== id))
    }, 5200)
  }, [])

  const value = useMemo(() => ({ push }), [push])

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div
        className="pointer-events-none fixed inset-x-0 bottom-[calc(64px+env(safe-area-inset-bottom))] z-[60] flex flex-col items-center gap-2 px-4 sm:bottom-5 sm:items-end"
        aria-live="polite"
        aria-atomic="false"
      >
        {items.map((t) => (
          <div
            key={t.id}
            className={cx(
              'pointer-events-auto flex w-full max-w-[420px] animate-riseIn items-start gap-2.5 rounded-card border px-3.5 py-2.5 text-[12.5px] font-medium leading-snug shadow-pop backdrop-blur-xl',
              t.tone === 'ok'
                ? 'border-okLine bg-okSoft/95 text-okText'
                : 'border-badLine bg-badSoft/95 text-bad',
            )}
          >
            <span className="mt-[5px] h-[6px] w-[6px] shrink-0 rounded-[1px] bg-current" aria-hidden="true" />
            <span>{t.text}</span>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  )
}

export function useToast(): ToastCtx {
  const ctx = useContext(ToastContext)
  if (!ctx) throw new Error('useToast harus dipakai di dalam ToastProvider')
  return ctx
}

/* ------------------------------------------------------------- ui states */

export function Skel({ className }: { className?: string }) {
  return <div className={cx('animate-pulse rounded bg-lineSoft', className)} />
}

export function LoadingRows({ rows = 4 }: { rows?: number }) {
  return (
    <div className="space-y-2.5" aria-busy="true" aria-live="polite">
      <span className="sr-only">Memuat data kontrak.</span>
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="flex items-center gap-3 border-b border-lineSoft py-3 last:border-0">
          <Skel className="h-3 w-3" />
          <Skel className="h-3.5 w-[38%]" />
          <Skel className="ml-auto h-3.5 w-10" />
          <Skel className="h-3.5 w-14" />
        </div>
      ))}
    </div>
  )
}

export function EmptyState({
  title, body, action,
}: {
  title: string
  body: string
  action?: ReactNode
}) {
  return (
    <div className="rounded-card border border-dashed border-lineStrong bg-surfaceSoft px-5 py-9 text-center">
      <p className="text-[13.5px] font-semibold text-ink">{title}</p>
      <p className="mx-auto mt-1.5 max-w-[44ch] text-[12.5px] leading-relaxed text-muted">{body}</p>
      {action && <div className="mt-4 flex justify-center">{action}</div>}
    </div>
  )
}

export function ErrorState({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div role="alert" className="rounded-card border border-badLine bg-badSoft px-5 py-6">
      <p className="text-[13.5px] font-semibold text-bad">Data tidak bisa dimuat</p>
      <p className="mt-1.5 max-w-[52ch] text-[12.5px] leading-relaxed text-bad">{message}</p>
      <Button variant="outline" className="mt-4" onClick={onRetry}>
        Coba lagi
      </Button>
    </div>
  )
}