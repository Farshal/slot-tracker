import { useEffect, useRef, useState } from 'react'
import { NavLink, useLocation } from 'react-router-dom'
import { cx } from './ui'
import type { User } from '../lib/types'

type NavItem = {
  to: string
  label: string
  hint: string
  short: string
}

const NAV: NavItem[] = [
  { to: '/dashboard', label: 'Dashboard', hint: 'Ringkasan sisa slot', short: 'Pantau' },
  { to: '/kontrak', label: 'Kontrak', hint: 'Daftar kontrak dan sisa slot', short: 'Sisa slot' },
  { to: '/rekap', label: 'Rekap', hint: 'Teks siap kirim WhatsApp', short: 'Kirim WA' },
  { to: '/database', label: 'Database', hint: 'Tema, media, jenis slot', short: 'Acuan' },
]

/* Navigation glyphs are drawn here rather than pulled from an icon set, so each
   one matches the thing it labels: bars for the overview, a document for the
   contracts, a chat bubble for the WhatsApp recap, stacked discs for the
   reference data. */
function NavIcon({ to }: { to: string }) {
  const base = { width: 18, height: 18, viewBox: '0 0 24 24', fill: 'none', 'aria-hidden': true } as const
  const stroke = {
    stroke: 'currentColor',
    strokeWidth: 1.7,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
  }

  if (to === '/dashboard') {
    return (
      <svg {...base}>
        <path d="M4 20V13M9.33 20V7M14.67 20v-9M20 20V4" {...stroke} />
      </svg>
    )
  }
  if (to === '/kontrak') {
    return (
      <svg {...base}>
        <path d="M6 3.75h7.5L19 9.25V20a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V4.75a1 1 0 0 1 1-1Z" {...stroke} />
        <path d="M13 3.75v5.5h5.5M8.5 13.5h7M8.5 17h4.5" {...stroke} />
      </svg>
    )
  }
  if (to === '/rekap') {
    return (
      <svg {...base}>
        <path d="M20 12.5a7.5 7.5 0 0 1-10.9 6.7L4 21l1.8-5.1A7.5 7.5 0 1 1 20 12.5Z" {...stroke} />
        <path d="M8.75 11.5h6.5M8.75 14.75h4" {...stroke} />
      </svg>
    )
  }
  return (
    <svg {...base}>
      <ellipse cx="12" cy="6" rx="7" ry="2.75" {...stroke} />
      <path d="M5 6v12c0 1.52 3.13 2.75 7 2.75s7-1.23 7-2.75V6" {...stroke} />
      <path d="M5 12c0 1.52 3.13 2.75 7 2.75s7-1.23 7-2.75" {...stroke} />
    </svg>
  )
}

function Brand({ ringkas = false }: { ringkas?: boolean }) {
  return (
    <div className="flex min-w-0 items-center gap-2.5">
      {/* The Komdigi wordmark is dark by design, so it sits on a white plate
          instead of being recoloured. Recolouring an official logo is not ours
          to do, and dark grey on a dark panel would be unreadable. */}
      <span className="grid shrink-0 place-items-center rounded-lg bg-white p-1 shadow-[0_1px_2px_rgba(0,0,0,0.4)]">
        <img
          src="/logo-komdigi.png"
          alt="Logo Kementerian Komunikasi dan Digital"
          width={1161}
          height={824}
          className={ringkas ? 'h-6 w-auto' : 'h-7 w-auto'}
        />
      </span>
      <span className="truncate text-[15px] font-bold tracking-[-0.02em] text-ink">Slot Tracker</span>
    </div>
  )
}

function NavLinks({ orientation }: { orientation: 'sidebar' | 'sheet' }) {
  return (
    <div className="flex flex-col gap-0.5">
      {NAV.map((item) => (
        <NavLink
          key={item.to}
          to={item.to}
          className={({ isActive }) =>
            cx(
              'group relative flex min-h-11 items-center gap-3 rounded-lg px-3 py-2 outline-offset-2 transition-colors',
              isActive
                ? 'bg-accentSoft text-accentDeep'
                : 'text-muted hover:bg-surfaceSoft hover:text-ink',
            )
          }
        >
          {({ isActive }) => (
            <>
              {/* The active row is marked by a bar and a weight change, not by
                  colour alone. */}
              <span
                aria-hidden="true"
                className={cx(
                  'absolute left-0 top-1/2 h-6 w-[3px] -translate-y-1/2 rounded-r-full transition-opacity',
                  isActive ? 'bg-accentStrong opacity-100' : 'opacity-0',
                )}
              />
              <span className={cx('shrink-0', isActive ? 'text-accentStrong' : 'text-faint group-hover:text-muted')}>
                <NavIcon to={item.to} />
              </span>
              <span className="min-w-0">
                <span className={cx('block text-[13px] leading-tight', isActive ? 'font-semibold' : 'font-medium')}>
                  {item.label}
                </span>
                {/* The hint earns its space in the navigation column, where the
                    width allows a second line without truncation. */}
                {orientation === 'sidebar' && (
                  <span
                    className={cx(
                      'mt-0.5 block truncate font-mono text-[10px] leading-tight tracking-tight',
                      isActive ? 'text-accentDeep/70' : 'text-faint',
                    )}
                  >
                    {item.hint}
                  </span>
                )}
              </span>
            </>
          )}
        </NavLink>
      ))}
    </div>
  )
}

export function Shell({
  user,
  onLogout,
  children,
}: {
  user: User
  onLogout: () => void
  children: React.ReactNode
}) {
  const [sheet, setSheet] = useState(false)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const sheetRef = useRef<HTMLDivElement>(null)
  const location = useLocation()

  useEffect(() => {
    setSheet(false)
  }, [location.pathname])

  useEffect(() => {
    if (!sheet) return
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        setSheet(false)
        triggerRef.current?.focus()
      }
    }
    document.addEventListener('keydown', onKey)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    sheetRef.current?.querySelector<HTMLElement>('a, button')?.focus()
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = prev
    }
  }, [sheet])

  return (
    <div className="min-h-dvh lg:flex">
      <a
        href="#utama"
        className="sr-only focus:not-sr-only focus:absolute focus:left-3 focus:top-3 focus:z-50 focus:rounded focus:border focus:border-accent focus:bg-surface focus:px-3 focus:py-2 focus:text-sm focus:text-ink focus:shadow-lift"
      >
        Lompat ke isi utama
      </a>

      {/* Desktop navigation lives in a fixed-height column so it stays in view
          while a long contract list scrolls. */}
      <aside className="hidden shrink-0 border-r border-line bg-surface/70 lg:sticky lg:top-0 lg:flex lg:h-dvh lg:w-[252px] lg:self-start lg:flex-col">
        <div className="border-b border-line px-4 py-4">
          <Brand />
          <p className="mt-2.5 font-mono text-[9.5px] uppercase leading-[1.45] tracking-[0.07em] text-faint">
            Tim Pengelolaan Ekosistem &amp; Kerja Sama Media
          </p>
        </div>

        <nav aria-label="Navigasi utama" className="min-h-0 flex-1 overflow-y-auto px-2.5 py-3">
          <NavLinks orientation="sidebar" />
        </nav>

        <div className="border-t border-line px-4 py-3">
          <p className="truncate text-[12.5px] font-semibold text-ink">{user.nama}</p>
          <p className="truncate font-mono text-[10px] text-faint">{user.email}</p>
          <button
            type="button"
            onClick={onLogout}
            className="mt-2.5 min-h-11 w-full rounded-lg border border-line bg-surface px-3 text-[12.5px] font-semibold text-muted shadow-soft transition-colors hover:border-badLine hover:bg-badSoft hover:text-bad sm:min-h-9"
          >
            Keluar
          </button>
        </div>
      </aside>

      <div className="min-w-0 flex-1">
        <header className="sticky top-0 z-30 border-b border-line/80 bg-surface/85 backdrop-blur-xl lg:hidden">
          <div className="flex h-16 items-center gap-3 px-4">
            <button
              ref={triggerRef}
              type="button"
              className="-ml-2 grid h-11 w-11 shrink-0 place-items-center rounded-lg text-ink hover:bg-surfaceSoft"
              aria-expanded={sheet}
              aria-controls="menu-ponsel"
              aria-label="Buka menu navigasi"
              onClick={() => setSheet(true)}
            >
              <span aria-hidden="true" className="space-y-[5px]">
                <span className="block h-[1.5px] w-[18px] rounded-full bg-current" />
                <span className="block h-[1.5px] w-[18px] rounded-full bg-current" />
                <span className="block h-[1.5px] w-[18px] rounded-full bg-current" />
              </span>
            </button>

            <div className="min-w-0 flex-1">
              <Brand ringkas />
            </div>
          </div>
        </header>

        {sheet && (
          <div className="fixed inset-0 z-40 lg:hidden">
            <button
              type="button"
              aria-label="Tutup menu"
              className="absolute inset-0 bg-black/60"
              onClick={() => {
                setSheet(false)
                triggerRef.current?.focus()
              }}
            />
            <div
              ref={sheetRef}
              id="menu-ponsel"
              role="dialog"
              aria-modal="true"
              aria-label="Menu navigasi"
              className="absolute inset-y-0 left-0 flex w-[86%] max-w-[330px] flex-col rounded-r-xl2 bg-surface shadow-float"
            >
              <div className="flex h-16 items-center justify-between gap-2 border-b border-line px-4">
                <Brand ringkas />
                <button
                  type="button"
                  aria-label="Tutup menu"
                  className="-mr-2 grid h-11 w-11 shrink-0 place-items-center rounded-lg text-muted hover:bg-surfaceSoft"
                  onClick={() => {
                    setSheet(false)
                    triggerRef.current?.focus()
                  }}
                >
                  <span aria-hidden="true" className="relative block h-4 w-4">
                    <span className="absolute left-0 top-1/2 block h-[1.5px] w-4 -translate-y-1/2 rotate-45 rounded-full bg-current" />
                    <span className="absolute left-0 top-1/2 block h-[1.5px] w-4 -translate-y-1/2 -rotate-45 rounded-full bg-current" />
                  </span>
                </button>
              </div>

              <nav aria-label="Navigasi utama" className="flex-1 overflow-y-auto px-2.5 py-3">
                <NavLinks orientation="sheet" />
              </nav>

              <div className="border-t border-line px-4 py-3">
                <p className="text-[13px] font-semibold text-ink">{user.nama}</p>
                <p className="font-mono text-[11px] text-faint">{user.email}</p>
                <button
                  type="button"
                  onClick={onLogout}
                  className="mt-3 min-h-11 w-full rounded-lg border border-line text-[13px] font-semibold text-muted hover:border-badLine hover:bg-badSoft hover:text-bad"
                >
                  Keluar
                </button>
              </div>
            </div>
          </div>
        )}

        <main id="utama" className="pb-24 lg:pb-0">
          {children}
        </main>

        <nav
          aria-label="Navigasi utama ponsel"
          className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl lg:hidden"
        >
          <div className="mx-auto grid max-w-lg grid-cols-4 gap-0.5 px-1.5 py-1.5">
            {NAV.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  cx(
                    'relative flex min-h-[52px] flex-col items-center justify-center gap-0.5 rounded-lg transition-colors',
                    isActive ? 'bg-accentSoft text-accentDeep' : 'text-muted',
                  )
                }
              >
                {({ isActive }) => (
                  <>
                    <span className="text-[12px] font-semibold leading-none">{item.label}</span>
                    <span
                      className={cx(
                        'font-mono text-[9px] leading-none tracking-tight',
                        isActive ? 'text-accentDeep/70' : 'text-faint',
                      )}
                    >
                      {item.short}
                    </span>
                  </>
                )}
              </NavLink>
            ))}
          </div>
        </nav>
      </div>
    </div>
  )
}

export function PageHead({
  kicker,
  title,
  intro,
  actions,
}: {
  kicker: string
  title: string
  intro?: string
  actions?: React.ReactNode
}) {
  return (
    <div className="border-b border-line/80 bg-gradient-to-r from-accentSoft/70 via-surface/85 to-irisSoft/70">
      <div className="mx-auto max-w-[1360px] px-4 pb-6 pt-7 sm:px-6 sm:pb-7 sm:pt-9">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="min-w-0">
            <p className="font-mono text-[10.5px] font-medium uppercase tracking-[0.16em] text-accentStrong">
              {kicker}
            </p>
            <h1 className="mt-2 text-[24px] font-bold leading-[1.12] tracking-[-0.03em] text-ink sm:text-[30px]">
              {title}
            </h1>
            {intro && (
              <p className="mt-2 max-w-[64ch] text-[13.5px] leading-relaxed text-muted">
                {intro}
              </p>
            )}
          </div>
          {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
        </div>
      </div>
    </div>
  )
}