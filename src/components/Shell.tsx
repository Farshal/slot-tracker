import { useCallback, useEffect, useRef, useState } from 'react'
import { NavLink, useLocation, useNavigate } from 'react-router-dom'
import {
  ArrowLeftToLine, ArrowRightFromLine, Database, LayoutDashboard, LogOut, MessageSquareQuote,
  PanelLeftClose, PanelLeftOpen, ScrollText, X,
} from 'lucide-react'
import { cx } from './ui'
import { AmbientBackground } from './ambient'
import type { User } from '../lib/types'

type NavItem = {
  to: string
  label: string
  hint: string
  short: string
  Icon: typeof LayoutDashboard
}

const NAV: NavItem[] = [
  {
    to: '/dashboard',
    label: 'Dashboard',
    hint: 'Ringkasan sisa slot',
    short: 'Pantau',
    Icon: LayoutDashboard,
  },
  {
    to: '/kontrak',
    label: 'Kontrak',
    hint: 'Daftar kontrak dan sisa slot',
    short: 'Sisa slot',
    Icon: ScrollText,
  },
  {
    to: '/rekap',
    label: 'Rekap',
    hint: 'Teks siap kirim WhatsApp',
    short: 'Kirim WA',
    Icon: MessageSquareQuote,
  },
  {
    to: '/database',
    label: 'Database',
    hint: 'Tema, media, jenis slot',
    short: 'Acuan',
    Icon: Database,
  },
]

function Brand({ ringkas = false }: { ringkas?: boolean }) {
  return (
    <div className={cx('flex items-center gap-2.5', ringkas ? 'min-w-0' : 'min-w-0')}>
      {/* The Komdigi wordmark is dark by design, so it sits on a white plate
          instead of being recoloured. Recolouring an official logo is not ours
          to do, and dark grey on a dark panel would be unreadable. */}
      <span className="relative grid shrink-0 place-items-center overflow-hidden rounded-[10px] bg-white p-1 shadow-[0_1px_2px_rgba(0,0,0,0.4)]">
        <img
          src="/logo-komdigi.png"
          alt="Logo Kementerian Komunikasi dan Digital"
          width={1161}
          height={824}
          className={ringkas ? 'h-6 w-auto' : 'h-7 w-auto'}
        />
      </span>
      <div className="min-w-0">
        <p className="truncate text-[15px] font-bold leading-tight tracking-[-0.02em] text-ink">
          Slot Tracker
        </p>
        <p className="truncate font-mono text-[9px] uppercase leading-tight tracking-[0.12em] text-faint">
          Register media
        </p>
      </div>
    </div>
  )
}

/**
 * One navigation row. The active row is not just tinted: it is a raised slab of
 * glass with the brand gradient behind it and a bright hairline on top, so the
 * current page reads as a physical tab you are standing on.
 */
function NavRow({
  item, collapsed, onNavigate,
}: {
  item: NavItem
  collapsed: boolean
  onNavigate?: () => void
}) {
  const { Icon } = item
  return (
    <NavLink
      to={item.to}
      onClick={onNavigate}
      title={collapsed ? item.label : undefined}
      className={({ isActive }) =>
        cx(
          'group relative flex min-h-11 items-center gap-3 rounded-xl px-2.5 py-2 outline-offset-2',
          'transition-[background-color,color,box-shadow] duration-200 ease-settle',
          collapsed && 'justify-center px-0',
          isActive
            ? 'bg-brandSoft text-ink shadow-[inset_0_1px_0_rgba(255,255,255,0.13),0_14px_30px_-22px_rgba(37,99,235,0.9)]'
            : 'text-muted hover:bg-white/[0.045] hover:text-ink',
        )
      }
    >
      {({ isActive }) => (
        <>
          {/* The gradient spine marks the live row from the far edge, which is
              the only place a vertical rail has room for one. */}
          <span
            aria-hidden="true"
            className={cx(
              'absolute left-0 top-1/2 h-6 w-[3px] -translate-y-1/2 rounded-r-full bg-brandLine transition-opacity duration-200',
              isActive ? 'opacity-100' : 'opacity-0',
            )}
          />
          <span
            className={cx(
              'grid h-7 w-7 shrink-0 place-items-center rounded-lg transition-colors',
              isActive
                ? 'bg-white/10 text-accentDeep shadow-[inset_0_1px_0_rgba(255,255,255,0.14)]'
                : 'text-faint group-hover:text-accentStrong',
            )}
          >
            <Icon size={16} strokeWidth={1.9} aria-hidden="true" />
          </span>

          {!collapsed && (
            <span className="min-w-0 flex-1">
              <span
                className={cx(
                  'block truncate text-[13px] leading-tight',
                  isActive ? 'font-semibold' : 'font-medium',
                )}
              >
                {item.label}
              </span>
              <span
                className={cx(
                  'mt-0.5 block truncate font-mono text-[9.5px] leading-tight tracking-tight',
                  isActive ? 'text-accentDeep/65' : 'text-faint/85',
                )}
              >
                {item.hint}
              </span>
            </span>
          )}

          {!collapsed && isActive && (
            <span
              aria-hidden="true"
              className="h-1.5 w-1.5 shrink-0 rounded-full bg-accentStrong shadow-[0_0_8px_2px_rgba(143,184,255,0.5)]"
            />
          )}
        </>
      )}
    </NavLink>
  )
}

/** Stored so the rail does not spring open again on every reload. */
function useRail(initial = false) {
  const [collapsed, setCollapsed] = useState(() => {
    try {
      return window.localStorage.getItem('nav:rail') === '1'
    } catch {
      return initial
    }
  })
  const toggle = useCallback(() => {
    setCollapsed((v) => {
      try {
        window.localStorage.setItem('nav:rail', v ? '0' : '1')
      } catch {
        /* private mode: the rail still works, it just forgets. */
      }
      return !v
    })
  }, [])
  return { collapsed, toggle }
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
  const { collapsed, toggle } = useRail()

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
      <AmbientBackground />

      <a
        href="#utama"
        className="sr-only focus:not-sr-only focus:absolute focus:left-3 focus:top-3 focus:z-50 focus:rounded focus:border focus:border-accent focus:bg-surface focus:px-3 focus:py-2 focus:text-sm focus:text-ink focus:shadow-lift"
      >
        Lompat ke isi utama
      </a>

      {/* ------------------------------------------------------------- desktop
          The sidebar is a slab of glass standing on the lit canvas: it stays
          translucent so the constellation drifts behind it, and it shrinks to a
          rail without losing its material. */}
      <aside
        className={cx(
          'relative hidden shrink-0 lg:sticky lg:top-0 lg:flex lg:h-dvh lg:flex-col',
          'border-r border-glassLine bg-glass-deep backdrop-blur-2xl',
          'transition-[width] duration-300 ease-settle',
          collapsed ? 'lg:w-[76px]' : 'lg:w-[264px]',
        )}
      >
        {/* The top edge of the slab catches the light. */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/25 to-transparent"
        />

        <div className={cx('flex items-start gap-2 px-3 pb-4 pt-4', collapsed && 'justify-center px-2')}>
          {collapsed ? (
            <button
              type="button"
              onClick={toggle}
              aria-label="Lebarkan menu"
              title="Lebarkan menu"
              className="group grid h-11 w-11 place-items-center rounded-xl transition-colors hover:bg-white/[0.06]"
            >
              <span className="grid h-9 w-9 place-items-center rounded-[10px] bg-white p-1 shadow-[0_1px_2px_rgba(0,0,0,0.4)] group-hover:hidden">
                <img
                  src="/logo-komdigi.png"
                  alt="Logo Kementerian Komunikasi dan Digital"
                  width={1161}
                  height={824}
                  className="h-6 w-auto"
                />
              </span>
              <PanelLeftOpen size={17} className="hidden text-muted group-hover:block" aria-hidden="true" />
            </button>
          ) : (
            <>
              <div className="min-w-0 flex-1">
                <Brand />
              </div>
              <button
                type="button"
                onClick={toggle}
                aria-label="Sempitkan menu"
                title="Sempitkan menu"
                className="-mr-1 mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-lg text-faint transition-colors hover:bg-white/[0.06] hover:text-ink"
              >
                <PanelLeftClose size={16} aria-hidden="true" />
              </button>
            </>
          )}
        </div>

        {!collapsed && (
          <div className="px-4 pb-3">
            <p className="rounded-lg border border-white/[0.05] bg-white/[0.025] px-2.5 py-2 font-mono text-[9px] uppercase leading-[1.55] tracking-[0.06em] text-faint">
              Tim Pengelolaan Ekosistem &amp; Kerja Sama Media
            </p>
          </div>
        )}

        <nav
          aria-label="Navigasi utama"
          className={cx('min-h-0 flex-1 overflow-y-auto py-2', collapsed ? 'px-2' : 'px-2.5')}
        >
          {!collapsed && (
            <p className="px-2.5 pb-1.5 pt-1 font-mono text-[9px] uppercase tracking-[0.16em] text-faint/70">
              Ruang kerja
            </p>
          )}
          <div className="flex flex-col gap-1">
            {NAV.map((item) => (
              <NavRow key={item.to} item={item} collapsed={collapsed} />
            ))}
          </div>
        </nav>

        {/* The account block is the bottom of the slab, separated by a hairline
            that fades out at both ends rather than cutting the glass in two. */}
        <div className="relative mt-auto px-2.5 pb-3">
          <span
            aria-hidden="true"
            className="absolute inset-x-3 -top-px h-px bg-gradient-to-r from-transparent via-white/12 to-transparent"
          />
          <div className={cx('mt-3', collapsed ? 'flex flex-col items-center gap-2' : 'space-y-2')}>
            {collapsed ? (
              <>
                <button
                  type="button"
                  onClick={onLogout}
                  aria-label="Keluar"
                  title={`Keluar (${user.nama})`}
                  className="grid h-10 w-10 place-items-center rounded-xl border border-white/[0.06] bg-white/[0.03] text-muted transition-colors hover:border-badLine hover:bg-badSoft hover:text-bad"
                >
                  <LogOut size={16} aria-hidden="true" />
                </button>
              </>
            ) : (
              <>
                <div className="flex items-center gap-2.5 rounded-xl border border-white/[0.055] bg-white/[0.028] px-2.5 py-2">
                  <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-brand text-[11px] font-bold text-white shadow-[0_4px_10px_-3px_rgba(37,99,235,0.8)]">
                    {user.nama.slice(0, 1).toUpperCase()}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[12.5px] font-semibold leading-tight text-ink">
                      {user.nama}
                    </p>
                    <p className="truncate font-mono text-[9.5px] leading-tight text-faint">
                      {user.email}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onLogout}
                  className="flex min-h-9 w-full items-center justify-center gap-1.5 rounded-xl border border-white/[0.06] bg-white/[0.02] px-3 text-[12px] font-semibold text-muted transition-colors hover:border-badLine hover:bg-badSoft hover:text-bad"
                >
                  <LogOut size={13} aria-hidden="true" />
                  Keluar
                </button>
              </>
            )}
          </div>
        </div>
      </aside>

      <div className="min-w-0 flex-1">
        {/* ---------------------------------------------------------------- mobile
            A glass top bar rather than a solid header, so the canvas continues
            underneath it while scrolling. */}
        <header className="sticky top-0 z-30 border-b border-glassLine bg-glass-deep backdrop-blur-2xl lg:hidden">
          <div className="flex h-16 items-center gap-3 px-4">
            <button
              ref={triggerRef}
              type="button"
              className="-ml-2 grid h-11 w-11 shrink-0 place-items-center rounded-xl text-ink transition-colors hover:bg-white/[0.06]"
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
              className="absolute inset-0 bg-black/70 backdrop-blur-sm"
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
              className="absolute inset-y-0 left-0 flex w-[86%] max-w-[340px] flex-col border-r border-glassLine bg-[rgba(12,19,32,0.96)] shadow-float backdrop-blur-2xl"
            >
              <div className="flex h-16 items-center justify-between gap-2 border-b border-glassLine px-4">
                <Brand ringkas />
                <button
                  type="button"
                  aria-label="Tutup menu"
                  className="-mr-2 grid h-11 w-11 shrink-0 place-items-center rounded-xl text-muted hover:bg-white/[0.06] hover:text-ink"
                  onClick={() => {
                    setSheet(false)
                    triggerRef.current?.focus()
                  }}
                >
                  <X size={18} aria-hidden="true" />
                </button>
              </div>

              <nav aria-label="Navigasi utama" className="flex-1 overflow-y-auto px-2.5 py-3">
                <div className="flex flex-col gap-1">
                  {NAV.map((item) => (
                    <NavRow
                      key={item.to}
                      item={item}
                      collapsed={false}
                      onNavigate={() => setSheet(false)}
                    />
                  ))}
                </div>
              </nav>

              <div className="border-t border-glassLine px-3 py-3">
                <div className="flex items-center gap-2.5 rounded-xl border border-white/[0.055] bg-white/[0.028] px-2.5 py-2">
                  <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-brand text-[11px] font-bold text-white">
                    {user.nama.slice(0, 1).toUpperCase()}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-[12.5px] font-semibold text-ink">{user.nama}</p>
                    <p className="truncate font-mono text-[10px] text-faint">{user.email}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onLogout}
                  className="mt-2 min-h-11 w-full rounded-xl border border-white/[0.07] text-[13px] font-semibold text-muted transition-colors hover:border-badLine hover:bg-badSoft hover:text-bad"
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

        {/* The phone navigation is glass too: four tabs on a floating slab,
            inset from the edges so the canvas frames it. */}
        <nav
          aria-label="Navigasi utama ponsel"
          className="fixed inset-x-0 bottom-0 z-20 pb-[env(safe-area-inset-bottom)] lg:hidden"
        >
          <div className="mx-2.5 mb-2.5 overflow-hidden rounded-2xl border border-glassLine bg-glass-deep shadow-float backdrop-blur-2xl">
            <div className="grid grid-cols-4 gap-0.5 px-1.5 py-1.5">
              {NAV.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className={({ isActive }) =>
                    cx(
                      'flex min-h-[52px] flex-col items-center justify-center gap-1 rounded-xl transition-colors',
                      isActive ? 'bg-brandSoft text-accentDeep' : 'text-faint hover:text-ink',
                    )
                  }
                >
                  {({ isActive }) => (
                    <>
                      <item.Icon size={17} strokeWidth={isActive ? 2.2 : 1.8} aria-hidden="true" />
                      <span className="text-[10.5px] font-semibold leading-none">{item.short}</span>
                    </>
                  )}
                </NavLink>
              ))}
            </div>
          </div>
        </nav>
      </div>
    </div>
  )
}

/**
 * The head of a page. It is a lit band rather than a flat strip: the brand
 * gradient burned into the far right corner, a hairline underline, and the
 * title carrying one hand-drawn accent from the caller when there is a number
 * worth pointing at.
 */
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
    <div className="relative overflow-hidden border-b border-glassLine">
      {/* The band is lit from the upper left, where the ambient bloom sits. */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-r from-accentSoft/55 via-transparent to-irisSoft/45"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-16 -top-24 h-[320px] w-[320px] rounded-full bg-[radial-gradient(circle,rgba(123,107,240,0.20),transparent_68%)] blur-2xl"
      />
      <div className="relative mx-auto max-w-[1400px] px-4 pb-6 pt-7 sm:px-6 sm:pb-7 sm:pt-9">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="min-w-0">
            <p className="flex items-center gap-2 font-mono text-[10px] font-medium uppercase tracking-[0.18em] text-accentStrong">
              <span aria-hidden="true" className="h-1 w-1 rounded-full bg-accentStrong" />
              {kicker}
            </p>
            <h1 className="mt-2.5 text-[25px] font-bold leading-[1.1] tracking-[-0.03em] text-ink sm:text-[31px]">
              {title}
            </h1>
            {intro && (
              <p className="mt-2 max-w-[66ch] text-[13.5px] leading-relaxed text-muted">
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

/* Re-exported so a page that needs to jump back to the list does not have to
   rebuild the arrow alignment. Kept here because it belongs to navigation. */
export function BackLink({ to, children }: { to: string; children: React.ReactNode }) {
  const navigate = useNavigate()
  return (
    <button
      type="button"
      onClick={() => navigate(to)}
      className="group inline-flex items-center gap-1.5 text-[12px] font-semibold text-muted transition-colors hover:text-ink"
    >
      <ArrowLeftToLine
        size={14}
        className="transition-transform duration-200 ease-settle group-hover:-translate-x-0.5"
        aria-hidden="true"
      />
      {children}
    </button>
  )
}

export { ArrowRightFromLine }