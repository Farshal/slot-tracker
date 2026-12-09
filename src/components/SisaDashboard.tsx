import { Link } from 'react-router-dom'
import { angka, tanggalPendek } from '../lib/format'
import type { Overview } from '../lib/types'
import { cx } from './ui'

/* One hue per tema, reused in the tema blocks below so the same colour always
   means the same tema. Colour groups; it never carries the value on its own. */
export type TemaTone = {
  dot: string
  bar: string
  soft: string
  chip: string
}

/* Each tema gets one hue, and that hue is reused everywhere the tema appears:
   the dot in this rail, the bar under it, the header wash of its block, and the
   chip on its card. On dark the wash runs from the hue's own deep soft colour
   into the surface, so the block reads as tinted rather than painted. */
export const TEMA_TONE: TemaTone[] = [
  {
    dot: 'bg-accent',
    bar: 'bg-gradient-to-r from-[#4A79F0] to-accent',
    soft: 'bg-gradient-to-r from-accentSoft via-[#141D2E] to-surface',
    chip: 'border-accentLine bg-accentSoft text-accentDeep',
  },
  {
    dot: 'bg-iris',
    bar: 'bg-gradient-to-r from-[#8172EE] to-iris',
    soft: 'bg-gradient-to-r from-irisSoft via-[#171630] to-surface',
    chip: 'border-irisLine bg-irisSoft text-irisDeep',
  },
  {
    dot: 'bg-mint',
    bar: 'bg-gradient-to-r from-[#22A08A] to-mint',
    soft: 'bg-gradient-to-r from-mintSoft via-[#0D2320] to-surface',
    chip: 'border-mintLine bg-mintSoft text-mintDeep',
  },
  {
    dot: 'bg-warn',
    bar: 'bg-gradient-to-r from-[#D79A28] to-warn',
    soft: 'bg-gradient-to-r from-warnSoft via-[#1F1B12] to-surface',
    chip: 'border-warnLine bg-warnSoft text-warnText',
  },
]

export function toneFor(index: number): TemaTone {
  return TEMA_TONE[index % TEMA_TONE.length]
}

/** Quota already spent, as a bar. Width is clamped so an over-quota tema fills the track. */
export function QuotaBar({
  terpakai,
  kuota,
  className,
  h = 'h-1.5',
  label,
}: {
  terpakai: number
  kuota: number
  className?: string
  h?: string
  label?: string
}) {
  const pct = kuota > 0 ? Math.min(100, Math.max(0, Math.round((terpakai / kuota) * 100))) : 0
  return (
    <div
      className={cx('w-full overflow-hidden rounded-full bg-surfaceInset', h)}
      role="img"
      aria-label={label ?? `${pct} persen kuota terpakai`}
    >
      <div
        className={cx('h-full rounded-full transition-[width] duration-300', className)}
        style={{ width: `${pct}%` }}
      />
    </div>
  )
}

function MiniStat({
  label,
  value,
  note,
  chip,
}: {
  label: string
  value: string
  note: string
  chip: string
}) {
  return (
    <div className={cx('rounded border px-2.5 py-2', chip)}>
      <p className="font-mono text-[9px] font-semibold uppercase tracking-[0.1em] opacity-80">
        {label}
      </p>
      <p className="tnum mt-0.5 text-[16px] font-bold leading-none">{value}</p>
      <p className="mt-0.5 text-[10px] leading-tight opacity-80">{note}</p>
    </div>
  )
}

/**
 * The register's left rail: total remaining slots, the split per tema, and the
 * counts that need a decision. It is sticky on desktop, so an admin can watch
 * the number while scrolling the contract list instead of scrolling back up.
 */
export function SisaDashboard({ o }: { o: Overview }) {
  const s = o.stats
  const persen = s.totalKuota > 0 ? Math.round((s.totalTerpakai / s.totalKuota) * 100) : 0
  const negatif = s.totalSisa < 0

  const kendala = [
    { key: 'berakhir', label: 'Hampir berakhir', n: o.nearing.length, tone: 'warn' as const },
    { key: 'lewat', label: 'Lewat kuota', n: o.over.length, tone: 'bad' as const },
    { key: 'habis', label: 'Slot habis', n: o.exhausted.length, tone: 'warn' as const },
  ]

  return (
    <section
      aria-labelledby="pantau-slot"
      className="overflow-hidden rounded-card border border-line bg-surface shadow-soft"
    >
      <div className="relative overflow-hidden border-b border-lineSoft bg-gradient-to-br from-accentSoft via-[#131C2C] to-irisSoft/70 px-4 pb-4 pt-3.5">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-12 -top-14 h-36 w-36 rounded-full bg-[radial-gradient(closest-side,rgba(91,75,214,0.28),rgba(91,75,214,0))]"
        />
        <div className="relative flex items-baseline justify-between gap-2">
          <h2
            id="pantau-slot"
            className="font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-accentDeep"
          >
            Dashboard sisa slot
          </h2>
          <span className="font-mono text-[10px] text-faint">{tanggalPendek(o.today)}</span>
        </div>

        <div className="relative mt-2 flex items-end gap-2">
          <p
            className={cx(
              'tnum text-[42px] font-bold leading-none tracking-[-0.045em]',
              negatif ? 'text-bad' : 'text-ink',
            )}
          >
            {angka(s.totalSisa)}
          </p>
          <p className="pb-1 text-[11.5px] leading-tight text-muted">
            slot
            <br />
            tersisa
          </p>
        </div>

        <div className="relative mt-3">
          <div className="flex items-baseline justify-between font-mono text-[10.5px] tabular-nums text-muted">
            <span>
              {angka(s.totalTerpakai)} dari {angka(s.totalKuota)}
            </span>
            <span className="font-semibold text-accentDeep">{persen}%</span>
          </div>
          <div className="mt-1.5">
            <QuotaBar
              terpakai={s.totalTerpakai}
              kuota={s.totalKuota}
              h="h-2"
              className="bg-gradient-to-r from-[#4A79F0] via-iris to-mint"
              label={`${persen} persen kuota terpakai dari ${angka(s.totalKuota)} slot`}
            />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2 px-3 py-3">
        <MiniStat
          label="Kontrak"
          value={angka(s.kontrak)}
          note={`${angka(s.kontrakAktif)} aktif`}
          chip="border-accentLine bg-accentSoft text-accentDeep"
        />
        <MiniStat
          label="Item tuntas"
          value={`${angka(s.itemSelesai)}/${angka(s.itemTotal)}`}
          note={s.itemTotal === 0 ? 'belum ada item' : 'sisa nol'}
          chip="border-mintLine bg-mintSoft text-mintDeep"
        />
      </div>

      <div className="border-t border-lineSoft px-3.5 py-3">
        <p className="font-mono text-[9.5px] font-semibold uppercase tracking-[0.12em] text-faint">
          Sisa per tema
        </p>
        <ul className="mt-2 space-y-2.5">
          {o.tema.map((t, i) => {
            const tone = toneFor(i)
            const pct = t.kuota > 0 ? Math.round((t.terpakai / t.kuota) * 100) : 0
            return (
              <li key={t.id}>
                <div className="flex items-baseline justify-between gap-2">
                  <span className="flex min-w-0 items-baseline gap-1.5">
                    <span
                      aria-hidden="true"
                      className={cx('h-[6px] w-[6px] shrink-0 rounded-[1px]', tone.dot)}
                    />
                    <span className="truncate text-[11.5px] font-medium text-ink" title={t.nama}>
                      {t.nama}
                    </span>
                  </span>
                  <span
                    className={cx(
                      'tnum shrink-0 font-mono text-[12px] font-bold',
                      t.sisa < 0 ? 'text-bad' : 'text-ink',
                    )}
                  >
                    {angka(t.sisa)}
                  </span>
                </div>
                <div className="mt-1">
                  <QuotaBar
                    terpakai={t.terpakai}
                    kuota={t.kuota}
                    className={tone.bar}
                    label={`${t.nama}: ${pct} persen terpakai, sisa ${angka(t.sisa)}`}
                  />
                </div>
              </li>
            )
          })}
        </ul>
      </div>

      <div className="border-t border-lineSoft bg-surfaceSoft px-3.5 py-3">
        <p className="font-mono text-[9.5px] font-semibold uppercase tracking-[0.12em] text-faint">
          Perlu keputusan
        </p>
        <ul className="mt-1.5 space-y-1">
          {kendala.map((k) => (
            <li key={k.key} className="flex items-baseline gap-2 text-[11.5px]">
              <span
                aria-hidden="true"
                className={cx(
                  'h-[6px] w-[6px] shrink-0 rounded-[1px]',
                  k.n > 0 ? (k.tone === 'bad' ? 'bg-badMark' : 'bg-warn') : 'bg-neutralMark',
                )}
              />
              <span className="text-muted">{k.label}</span>
              <span
                className={cx(
                  'tnum ml-auto font-mono font-semibold',
                  k.n > 0 ? (k.tone === 'bad' ? 'text-bad' : 'text-warn') : 'text-faint',
                )}
              >
                {k.n}
              </span>
            </li>
          ))}
        </ul>
        <a
          href="#daftar-kontrak"
          className="mt-2.5 inline-flex min-h-9 items-center gap-1 rounded text-[11.5px] font-semibold text-accentStrong underline decoration-1 underline-offset-2 hover:text-accentDeep"
        >
          Lihat kontraknya
        </a>
      </div>

      <Link
        to="/rekap"
        className="flex min-h-11 items-center justify-center gap-1.5 border-t border-lineSoft bg-surface px-3.5 py-3 text-[12px] font-semibold text-accentStrong transition-colors hover:bg-accentSoft"
      >
        Susun rekap WhatsApp
      </Link>
    </section>
  )
}