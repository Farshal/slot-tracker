import { useEffect, useRef, useState } from 'react'
import { angka } from '../lib/format'
import { cx } from './ui'

/* Colours are literal hex because SVG strokes and fills cannot take a Tailwind
   class. They are the same values the tema bars use, so a colour means the same
   tema in the chart and in the list below it. */
export const SERI_WARNA = ['#4A79F0', '#8172EE', '#22A08A', '#D79A28'] as const

const BULAN_PENDEK = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des']

export function bulanPendek(ym: string): string {
  const m = Number((ym || '').slice(5, 7))
  return BULAN_PENDEK[m - 1] ?? ym
}

/** Width of the container, so text stays at its real size instead of shrinking
 *  with a scaled viewBox. A chart whose labels become 5px on a phone is unreadable. */
function useLebar<T extends HTMLElement>() {
  const ref = useRef<T | null>(null)
  const [w, setW] = useState(0)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const ro = new ResizeObserver((entries) => {
      const width = entries[0]?.contentRect.width ?? 0
      setW(Math.round(width))
    })
    ro.observe(el)
    setW(Math.round(el.getBoundingClientRect().width))
    return () => ro.disconnect()
  }, [])
  return { ref, w }
}

/** Rounds the axis top up to a number a person can divide in their head. */
function sumbuMax(nilai: number): number {
  if (!Number.isFinite(nilai) || nilai <= 0) return 10
  const langkah = [1, 2, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1000]
  for (const s of langkah) {
    const kandidat = Math.ceil(nilai / s) * s
    if (kandidat / s <= 5) return kandidat
  }
  return Math.ceil(nilai / 1000) * 1000
}

type Seri = { nama: string; warna: string; points: number[] }

/**
 * Cumulative usage per month. A cumulative line is the honest shape here: the
 * question is how much of the contract has been spent by a date, and a raw
 * per-month bar would show returns as negative spikes that read as errors.
 */
export function LineChart({
  months,
  series,
  batas,
  batasLabel,
  tinggi = 230,
}: {
  months: string[]
  series: Seri[]
  batas?: number
  batasLabel?: string
  tinggi?: number
}) {
  const { ref, w } = useLebar<HTMLDivElement>()
  const padKiri = 42
  const padKanan = 14
  const padAtas = 14
  const padBawah = 26

  const semuaNilai = [...series.flatMap((s) => s.points), batas ?? 0]
  const max = sumbuMax(Math.max(...semuaNilai, 1))
  const lebarPlot = Math.max(10, w - padKiri - padKanan)
  const tinggiPlot = Math.max(10, tinggi - padAtas - padBawah)

  const x = (i: number) =>
    padKiri + (months.length <= 1 ? lebarPlot / 2 : (i / (months.length - 1)) * lebarPlot)
  const y = (v: number) => padAtas + tinggiPlot - (Math.min(v, max) / max) * tinggiPlot

  const garis = [0, 0.25, 0.5, 0.75, 1].map((f) => ({
    v: Math.round(max * f),
    y: padAtas + tinggiPlot - f * tinggiPlot,
  }))

  const label =
    series.length === 1
      ? `Grafik garis pemakaian ${series[0].nama} per bulan`
      : `Grafik garis pemakaian kumulatif per tema per bulan`

  /* Three series usually end within a few pixels of each other, so end labels
     drawn at their true y would overlap into one illegible blob. Sort by y,
     push each one at least GAP apart, then shift the group back up if the
     spread pushed it past the plot floor. */
  const labelAkhir = (() => {
    const raw = series
      .filter((s) => s.points.length > 0)
      .map((s) => ({
        nama: s.nama,
        warna: s.warna,
        nilai: s.points[s.points.length - 1],
        y: y(s.points[s.points.length - 1]) - 4,
      }))
      .sort((a, b) => a.y - b.y)
    const GAP = 13
    for (let i = 1; i < raw.length; i++) {
      if (raw[i].y - raw[i - 1].y < GAP) raw[i].y = raw[i - 1].y + GAP
    }
    const dasar = padAtas + tinggiPlot - 2
    const lebih = raw.length ? raw[raw.length - 1].y - dasar : 0
    if (lebih > 0) for (const l of raw) l.y -= lebih
    const atas = padAtas + 8
    if (raw.length && raw[0].y < atas) {
      const geser = atas - raw[0].y
      for (const l of raw) l.y += geser
    }
    return raw
  })()


  return (
    <div ref={ref} className="w-full">
      {w > 0 && (
        <svg width={w} height={tinggi} role="img" aria-label={label} className="block overflow-visible">
          <title>{label}</title>
          {garis.map((g) => (
            <g key={g.y}>
              <line
                x1={padKiri}
                x2={w - padKanan}
                y1={g.y}
                y2={g.y}
                stroke="#1F2B3E"
                strokeWidth={1}
              />
              <text
                x={padKiri - 8}
                y={g.y + 3.5}
                textAnchor="end"
                fill="#8896B0"
                fontSize={10}
                fontFamily="var(--mono, monospace)"
              >
                {angka(g.v)}
              </text>
            </g>
          ))}

          {batas !== undefined && batas > 0 && (
            <g>
              <line
                x1={padKiri}
                x2={w - padKanan}
                y1={y(batas)}
                y2={y(batas)}
                stroke="#52687F"
                strokeWidth={1.5}
                strokeDasharray="5 4"
              />
              <text
                x={w - padKanan}
                y={y(batas) - 5}
                textAnchor="end"
                fill="#A4B1C8"
                fontSize={10}
                fontFamily="var(--mono, monospace)"
              >
                {batasLabel ?? `kuota ${angka(batas)}`}
              </text>
            </g>
          )}

          {months.map((m, i) => (
            <text
              key={m}
              x={x(i)}
              y={tinggi - 8}
              textAnchor="middle"
              fill="#8896B0"
              fontSize={10.5}
              fontFamily="var(--mono, monospace)"
            >
              {bulanPendek(m)}
            </text>
          ))}

          {series.map((s) => {
            const d = s.points
              .map((v, i) => `${i === 0 ? 'M' : 'L'}${x(i).toFixed(1)},${y(v).toFixed(1)}`)
              .join(' ')
            const akhir = s.points.length - 1
            return (
              <g key={s.nama}>
                <path d={d} fill="none" stroke={s.warna} strokeWidth={2} strokeLinejoin="round" />
                {s.points.map((v, i) => (
                  <circle key={i} cx={x(i)} cy={y(v)} r={i === akhir ? 3.5 : 2} fill={s.warna}>
                    <title>{`${s.nama}, ${bulanPendek(months[i])} ${months[i].slice(0, 4)}: ${angka(v)} slot terpakai`}</title>
                  </circle>
                ))}
                {s.points.length > 0 && (() => {
                  const lbl = labelAkhir.find((l) => l.nama === s.nama)
                  if (!lbl) return null
                  /* The last point sits at the right edge of the plot, so a label
                     placed to its right would spill outside the panel. Put the
                     number on whichever side still fits. */
                  const px = x(akhir)
                  const kanan = w - padKanan
                  const lebarLabel = angka(lbl.nilai).length * 6.4 + 6
                  const muatKanan = px + 6 + lebarLabel <= kanan
                  return (
                    <text
                      x={muatKanan ? px + 6 : px - 6}
                      y={lbl.y}
                      textAnchor={muatKanan ? 'start' : 'end'}
                      fill={s.warna}
                      fontSize={10.5}
                      fontWeight={600}
                      fontFamily="var(--mono, monospace)"
                    >
                      {angka(lbl.nilai)}
                    </text>
                  )
                })()}
              </g>
            )
          })}
        </svg>
      )}

      <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1.5">
        {series.map((s) => (
          <li key={s.nama} className="flex items-center gap-1.5 text-[11px] text-muted">
            <span
              aria-hidden="true"
              className="h-[3px] w-3.5 shrink-0 rounded-full"
              style={{ background: s.warna }}
            />
            <span className="truncate">{s.nama}</span>
          </li>
        ))}
        {batas !== undefined && batas > 0 && (
          <li className="flex items-center gap-1.5 text-[11px] text-muted">
            <span
              aria-hidden="true"
              className="h-0 w-3.5 shrink-0 border-t-2 border-dashed border-[#52687F]"
            />
            <span>{batasLabel ?? `kuota ${angka(batas)}`}</span>
          </li>
        )}
      </ul>

      <div className="sr-only">
      <table>
        <caption>{label}</caption>
        <thead>
          <tr>
            <th scope="col">Bulan</th>
            {series.map((s) => (
              <th key={s.nama} scope="col">
                {s.nama}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {months.map((m, i) => (
            <tr key={m}>
              <th scope="row">{m}</th>
              {series.map((s) => (
                <td key={s.nama}>{s.points[i]}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      </div>
    </div>
  )
}

/**
 * Two bars per month: slots taken and slots handed back. Side by side rather
 * than stacked, because a return is a correction and must not look like it adds
 * to the total.
 */
export function BarChart({
  data,
  tinggi = 200,
}: {
  data: { month: string; pakai: number; kembali: number }[]
  tinggi?: number
}) {
  const { ref, w } = useLebar<HTMLDivElement>()
  const padKiri = 34
  const padKanan = 10
  const padAtas = 16
  const padBawah = 24

  const max = sumbuMax(Math.max(...data.map((d) => d.pakai), 1))
  const lebarPlot = Math.max(10, w - padKiri - padKanan)
  const tinggiPlot = Math.max(10, tinggi - padAtas - padBawah)
  const slot = lebarPlot / Math.max(1, data.length)
  const lebarBar = Math.max(5, Math.min(18, slot * 0.28))
  const y = (v: number) => padAtas + tinggiPlot - (Math.min(v, max) / max) * tinggiPlot
  const garis = [0, 0.5, 1].map((f) => ({
    v: Math.round(max * f),
    y: padAtas + tinggiPlot - f * tinggiPlot,
  }))

  return (
    <div ref={ref} className="w-full">
      {w > 0 && (
        <svg
          width={w}
          height={tinggi}
          role="img"
          aria-label="Grafik batang slot dipakai dan dikembalikan per bulan"
          className="block overflow-visible"
        >
          <title>Slot dipakai dan dikembalikan per bulan</title>
          {garis.map((g) => (
            <g key={g.y}>
              <line x1={padKiri} x2={w - padKanan} y1={g.y} y2={g.y} stroke="#1F2B3E" strokeWidth={1} />
              <text
                x={padKiri - 7}
                y={g.y + 3.5}
                textAnchor="end"
                fill="#8896B0"
                fontSize={10}
                fontFamily="var(--mono, monospace)"
              >
                {angka(g.v)}
              </text>
            </g>
          ))}

          {data.map((d, i) => {
            const tengah = padKiri + slot * i + slot / 2
            const xPakai = tengah - lebarBar - 1.5
            const xKembali = tengah + 1.5
            const hPakai = padAtas + tinggiPlot - y(d.pakai)
            const hKembali = padAtas + tinggiPlot - y(d.kembali)
            return (
              <g key={d.month}>
                {d.pakai > 0 && (
                  <rect x={xPakai} y={y(d.pakai)} width={lebarBar} height={hPakai} rx={2} fill="#4A79F0">
                    <title>{`${bulanPendek(d.month)} ${d.month.slice(0, 4)}: ${angka(d.pakai)} slot dipakai`}</title>
                  </rect>
                )}
                {d.kembali > 0 && (
                  <rect x={xKembali} y={y(d.kembali)} width={lebarBar} height={hKembali} rx={2} fill="#22A08A">
                    <title>{`${bulanPendek(d.month)} ${d.month.slice(0, 4)}: ${angka(d.kembali)} slot dikembalikan`}</title>
                  </rect>
                )}
                {d.pakai > 0 && (
                  <text
                    x={xPakai + lebarBar / 2}
                    y={y(d.pakai) - 5}
                    textAnchor="middle"
                    fill="#C2D8FF"
                    fontSize={10}
                    fontFamily="var(--mono, monospace)"
                  >
                    {angka(d.pakai)}
                  </text>
                )}
                <text
                  x={tengah}
                  y={tinggi - 7}
                  textAnchor="middle"
                  fill="#8896B0"
                  fontSize={10.5}
                  fontFamily="var(--mono, monospace)"
                >
                  {bulanPendek(d.month)}
                </text>
              </g>
            )
          })}
        </svg>
      )}

      <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1.5">
        <li className="flex items-center gap-1.5 text-[11px] text-muted">
          <span aria-hidden="true" className="h-2.5 w-2.5 shrink-0 rounded-[2px] bg-[#4A79F0]" />
          Dipakai
        </li>
        <li className="flex items-center gap-1.5 text-[11px] text-muted">
          <span aria-hidden="true" className="h-2.5 w-2.5 shrink-0 rounded-[2px] bg-[#22A08A]" />
          Dikembalikan
        </li>
      </ul>

      <div className="sr-only">
      <table>
        <caption>Slot dipakai dan dikembalikan per bulan</caption>
        <thead>
          <tr>
            <th scope="col">Bulan</th>
            <th scope="col">Dipakai</th>
            <th scope="col">Dikembalikan</th>
          </tr>
        </thead>
        <tbody>
          {data.map((d) => (
            <tr key={d.month}>
              <th scope="row">{d.month}</th>
              <td>{d.pakai}</td>
              <td>{d.kembali}</td>
            </tr>
          ))}
        </tbody>
      </table>
      </div>
    </div>
  )
}

/**
 * Share of total quota per tema. A donut is the right shape only because the
 * parts genuinely sum to one whole; each slice is labelled with its number so
 * the reader never has to estimate an angle.
 */
export function DonutChart({
  slices,
  total,
  satuan = 'slot',
}: {
  slices: { nama: string; nilai: number; warna: string }[]
  total: number
  satuan?: string
}) {
  const ukuran = 168
  const r = 62
  const tebal = 20
  const keliling = 2 * Math.PI * r
  const jumlah = slices.reduce((s, x) => s + x.nilai, 0)

  let offset = 0
  const busur = slices.map((s) => {
    const bagian = jumlah > 0 ? s.nilai / jumlah : 0
    const panjang = bagian * keliling
    const item = { ...s, panjang, offset, bagian }
    offset += panjang
    return item
  })

  return (
    <div className="flex flex-col items-center gap-4 sm:flex-row sm:items-center sm:gap-5">
      <svg
        width={ukuran}
        height={ukuran}
        viewBox={`0 0 ${ukuran} ${ukuran}`}
        role="img"
        aria-label={`Komposisi kuota per tema, total ${angka(total)} ${satuan}`}
        className="shrink-0"
      >
        <title>{`Komposisi kuota per tema, total ${angka(total)} ${satuan}`}</title>
        <g transform={`translate(${ukuran / 2}, ${ukuran / 2}) rotate(-90)`}>
          <circle r={r} fill="none" stroke="#1F2B3E" strokeWidth={tebal} />
          {busur.map((b) => (
            <circle
              key={b.nama}
              r={r}
              fill="none"
              stroke={b.warna}
              strokeWidth={tebal}
              strokeDasharray={`${b.panjang} ${keliling - b.panjang}`}
              strokeDashoffset={-b.offset}
            >
              <title>{`${b.nama}: ${angka(b.nilai)} ${satuan} (${Math.round(b.bagian * 100)}%)`}</title>
            </circle>
          ))}
        </g>
        <text
          x={ukuran / 2}
          y={ukuran / 2 - 4}
          textAnchor="middle"
          fill="#E9EFFA"
          fontSize={22}
          fontWeight={700}
          fontFamily="var(--mono, monospace)"
        >
          {angka(total)}
        </text>
        <text
          x={ukuran / 2}
          y={ukuran / 2 + 14}
          textAnchor="middle"
          fill="#8896B0"
          fontSize={10}
          fontFamily="var(--mono, monospace)"
        >
          {satuan}
        </text>
      </svg>

      <ul className="min-w-0 flex-1 space-y-2">
        {slices.map((s) => {
          const pct = jumlah > 0 ? Math.round((s.nilai / jumlah) * 100) : 0
          return (
            <li key={s.nama} className="flex items-baseline gap-2">
              <span
                aria-hidden="true"
                className="mt-[5px] h-2 w-2 shrink-0 rounded-[2px]"
                style={{ background: s.warna }}
              />
              <span className="min-w-0 flex-1 truncate text-[11.5px] text-muted" title={s.nama}>
                {s.nama}
              </span>
              <span className="tnum shrink-0 font-mono text-[11.5px] font-semibold text-ink">
                {angka(s.nilai)}
              </span>
              <span className="tnum w-9 shrink-0 text-right font-mono text-[10.5px] text-faint">
                {pct}%
              </span>
            </li>
          )
        })}
      </ul>
    </div>
  )
}

/**
 * Media with the least room left. Rendered as bars rather than a chart library
 * call because the value is one number per row and a bar communicates "how full"
 * faster than a column does when the labels are media names.
 */
export function SisaBars({
  rows,
}: {
  rows: { id: string; nama: string; sisa: number; kuota: number; warna: string }[]
}) {
  if (rows.length === 0) {
    return <p className="px-1 py-2 text-[12px] text-muted">Belum ada kontrak aktif untuk dibandingkan.</p>
  }
  const max = Math.max(...rows.map((r) => r.kuota), 1)
  return (
    <ul className="space-y-2.5">
      {rows.map((r) => {
        const lebarKuota = (r.kuota / max) * 100
        const lebarSisa = r.kuota > 0 ? (Math.max(0, r.sisa) / r.kuota) * lebarKuota : 0
        return (
          <li key={r.id}>
            <div className="flex items-baseline justify-between gap-2">
              <span className="min-w-0 truncate text-[11.5px] font-medium text-ink" title={r.nama}>
                {r.nama}
              </span>
              <span
                className={cx(
                  'tnum shrink-0 font-mono text-[11.5px] font-semibold',
                  r.sisa < 0 ? 'text-bad' : r.sisa === 0 ? 'text-warn' : 'text-ink',
                )}
              >
                {angka(r.sisa)}
                <span className="ml-1 font-normal text-faint">/ {angka(r.kuota)}</span>
              </span>
            </div>
            <div className="mt-1 h-2 w-full overflow-hidden rounded-full bg-surfaceInset">
              <div
                className="h-full rounded-full bg-line"
                style={{ width: `${lebarKuota}%` }}
              >
                <div
                  className="h-full rounded-full"
                  style={{ width: `${lebarKuota > 0 ? (lebarSisa / lebarKuota) * 100 : 0}%`, background: r.warna }}
                />
              </div>
            </div>
          </li>
        )
      })}
    </ul>
  )
}
