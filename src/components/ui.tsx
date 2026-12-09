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

/* The primary button is the only element in the product that carries a
   gradient, and it carries it to read as raised: a lighter top face, a hairline
   highlight inside the top edge, and a shadow underneath. Pressing it sinks by
   one pixel and drops the shadow. Everything else sits flat on the canvas.
   The stops are literal hexes on purpose: accentStrong and accentDeep are the
   light text tints on dark surfaces, so the button must not borrow them. Every
   stop below keeps white text above 4.7:1. */
const VARIANTS: Record<Variant, string> = {
  primary:
    'border-accent bg-gradient-to-b from-[#3B6BE6] to-accent text-white ' +
    'shadow-[inset_0_1px_0_rgba(255,255,255,0.22),0_1px_2px_rgba(0,0,0,0.5),0_6px_16px_-6px_rgba(37,99,235,0.65)] ' +
    'hover:from-[#3466E4] hover:to-[#1D4ED8] hover:shadow-[inset_0_1px_0_rgba(255,255,255,0.2),0_2px_4px_rgba(0,0,0,0.5),0_10px_22px_-8px_rgba(37,99,235,0.7)] ' +
    'active:translate-y-px active:from-[#2F62E2] active:to-[#1E40AF] ' +
    'active:shadow-[inset_0_1px_2px_rgba(0,0,0,0.4)] ' +
    'disabled:translate-y-0 disabled:border-line disabled:bg-none disabled:bg-disabledBg ' +
    'disabled:text-disabledFg disabled:shadow-none',
  outline:
    'border-line bg-surface text-ink shadow-soft hover:border-lineStrong hover:bg-surfaceSoft ' +
    'hover:shadow-lift active:translate-y-px active:bg-surfaceSoft active:shadow-none ' +
    'disabled:translate-y-0 disabled:border-lineSoft disabled:bg-surface disabled:text-faint disabled:shadow-none',
  quiet:
    'border-transparent bg-transparent text-muted hover:bg-surfaceSoft hover:text-ink ' +
    'active:bg-lineSoft disabled:bg-transparent disabled:text-faint',
  danger:
    'border-badLine bg-surface text-bad shadow-soft hover:border-bad hover:bg-badSoft ' +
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
        'inline-flex items-center justify-center gap-1.5 rounded border font-semibold tracking-[-0.005em]',
        'transition-[background-color,border-color,box-shadow,transform,color] duration-150',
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
  'w-full rounded border border-line bg-surfaceInset px-3 text-[13px] text-ink placeholder:text-faint ' +
  'shadow-[inset_0_1px_2px_rgba(0,0,0,0.45)] transition-[border-color,box-shadow] ' +
  'hover:border-lineStrong focus:border-accentStrong focus:shadow-[inset_0_1px_2px_rgba(0,0,0,0.4),0_0_0_3px_rgba(143,184,255,0.22)] ' +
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
          'relative my-auto w-full rounded-xl2 border border-line bg-surface shadow-float',
          width === 'sm' && 'max-w-[400px]',
          width === 'md' && 'max-w-[540px]',
          width === 'lg' && 'max-w-[780px]',
        )}
      >
        <div className="flex items-start justify-between gap-4 border-b border-lineSoft px-5 py-4">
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
              'pointer-events-auto flex w-full max-w-[420px] items-start gap-2.5 rounded-card border px-3.5 py-2.5 text-[12.5px] font-medium leading-snug shadow-lift',
              t.tone === 'ok'
                ? 'border-okLine bg-okSoft text-okText'
                : 'border-badLine bg-badSoft text-bad',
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