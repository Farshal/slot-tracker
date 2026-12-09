import { angka } from '../lib/format'
import { cx } from './ui'

export type MediaInsightRow = {
  nama: string
  kuota: number
  terpakai: number
  sisa: number
  kontrak: number
  tema: string[]
}

/** Ratio of used quota, guarded so a contract without quota cannot divide by zero. */
function persen(row: MediaInsightRow) {
  return row.kuota > 0 ? Math.round((row.terpakai / row.kuota) * 100) : 0
}

/**
 * Per-media view of the same numbers the contract table shows. A media name can
 * appear in several temas, so the rows are aggregated by name here: the admin
 * asks "which outlet is eating the budget" and that answer only exists once the
 * contracts are summed.
 */
export function InsightMedia({ rows }: { rows: MediaInsightRow[] }) {
  if (rows.length === 0) {
    return (
      <p className="py-2 text-[12px] leading-relaxed text-muted">
        Belum ada media dengan kontrak aktif, jadi belum ada yang bisa dibandingkan.
        Tambahkan kontrak lebih dulu lewat halaman kontrak.
      </p>
    )
  }

  const totalKuota = rows.reduce((a, r) => a + r.kuota, 0)
  const totalTerpakai = rows.reduce((a, r) => a + r.terpakai, 0)
  const habis = rows.filter((r) => r.sisa <= 0)
  const cepat = [...rows].sort((a, b) => persen(b) - persen(a) || b.terpakai - a.terpakai)[0]
  const longgar = [...rows].sort((a, b) => b.sisa - a.sisa)[0]
  const rata = rows.length > 0 ? Math.round(totalTerpakai / rows.length) : 0

  const urut = [...rows].sort((a, b) => persen(b) - persen(a) || b.terpakai - a.terpakai)

  return (
    <div className="space-y-4">
      <div className="grid gap-2.5 sm:grid-cols-3">
        <div className="rounded-card border border-accentLine bg-accentSoft/60 px-3 py-2.5">
          <p className="font-mono text-[9px] font-semibold uppercase tracking-[0.1em] text-faint">
            Media aktif
          </p>
          <p className="tnum mt-1 text-[19px] font-bold leading-none text-ink">
            {angka(rows.length)}
          </p>
          <p className="mt-1 text-[10.5px] leading-tight text-muted">
            {angka(totalKuota)} slot dikelola
          </p>
        </div>
        <div className="rounded-card border border-irisLine bg-irisSoft/60 px-3 py-2.5">
          <p className="font-mono text-[9px] font-semibold uppercase tracking-[0.1em] text-faint">
            Rata-rata per media
          </p>
          <p className="tnum mt-1 text-[19px] font-bold leading-none text-ink">
            {angka(rata)}
          </p>
          <p className="mt-1 text-[10.5px] leading-tight text-muted">slot terpakai</p>
        </div>
        <div
          className={cx(
            'rounded-card border px-3 py-2.5',
            habis.length > 0 ? 'border-warnLine bg-warnSoft/60' : 'border-mintLine bg-mintSoft/60',
          )}
        >
          <p className="font-mono text-[9px] font-semibold uppercase tracking-[0.1em] text-faint">
            Perlu tambahan
          </p>
          <p
            className={cx(
              'tnum mt-1 text-[19px] font-bold leading-none',
              habis.length > 0 ? 'text-warnText' : 'text-mintDeep',
            )}
          >
            {angka(habis.length)}
          </p>
          <p className="mt-1 text-[10.5px] leading-tight text-muted">
            media dengan sisa nol atau minus
          </p>
        </div>
      </div>

      <ul className="space-y-2.5 border-t border-lineSoft pt-3.5">
        {urut.map((r) => {
          const pct = persen(r)
          const lebar = Math.min(100, Math.max(0, pct))
          const warna =
            r.sisa < 0
              ? 'linear-gradient(90deg,#E5493C,#FFA198)'
              : r.sisa === 0
                ? 'linear-gradient(90deg,#E0A32B,#F3C56F)'
                : pct >= 75
                  ? 'linear-gradient(90deg,#4A79F0,#8FB8FF)'
                  : 'linear-gradient(90deg,#22A08A,#96E4D5)'
          return (
            <li key={r.nama}>
              <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                <span className="min-w-0 flex-1 truncate text-[12px] font-semibold text-ink">
                  {r.nama}
                </span>
                <span className="font-mono text-[10px] text-faint">
                  {r.kontrak} kontrak
                </span>
                <span className="tnum shrink-0 font-mono text-[11px] text-muted">
                  {angka(r.terpakai)}/{angka(r.kuota)}
                </span>
                <span className="tnum w-9 shrink-0 text-right font-mono text-[11px] font-semibold text-ink">
                  {pct}%
                </span>
              </div>
              <div
                aria-hidden="true"
                className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-surfaceInset"
              >
                <div
                  className="h-full rounded-full"
                  style={{ width: `${lebar}%`, background: warna }}
                />
              </div>
              {r.tema.length > 1 && (
                <p className="mt-0.5 truncate font-mono text-[9.5px] text-faint">
                  {r.tema.join(' · ')}
                </p>
              )}
            </li>
          )
        })}
      </ul>

      <div className="rounded-card border border-line bg-surfaceSoft px-3 py-2.5">
        <p className="text-[11.5px] leading-relaxed text-muted">
          <span className="font-semibold text-ink">{cepat.nama}</span> paling cepat menyerap kuota:{' '}
          <span className="tnum font-mono text-ink">
            {angka(cepat.terpakai)} dari {angka(cepat.kuota)} slot
          </span>{' '}
          ({persen(cepat)}%).{' '}
          <span className="font-semibold text-ink">{longgar.nama}</span> masih paling longgar dengan{' '}
          <span className="tnum font-mono text-ink">{angka(longgar.sisa)} slot</span> belum terpakai.
          {habis.length > 0 && (
            <>
              {' '}
              {angka(habis.length)} media sudah tidak punya sisa, jadi penambahan konten berikutnya
              perlu kuota baru atau adendum.
            </>
          )}
        </p>
      </div>
    </div>
  )
}
