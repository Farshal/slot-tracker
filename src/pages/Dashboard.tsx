import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowUpRight, CircleAlert, Clock3, FileWarning, TrendingUp } from 'lucide-react'
import { ApiError, api } from '../lib/api'
import { angka, tanggalPendek } from '../lib/format'
import type { Overview, Trend } from '../lib/types'
import { PageHead } from '../components/Shell'
import { QuotaBar, toneFor } from '../components/SisaDashboard'
import { BarChart, DonutChart, LineChart, SERI_WARNA, SisaBars } from '../components/charts'
import { InsightMedia, type MediaInsightRow } from '../components/InsightMedia'
import { Highlight, OrbitMotion, Reveal } from '../components/fx'
import {
  Button, EmptyState, ErrorState, LoadingRows, SisaNumber, StatusMark, cx,
} from '../components/ui'

/**
 * One panel of glass with a question as its title, so the reader knows what the
 * chart answers before looking at the shape. The panel is hoverable: the
 * spotlight follows the pointer across it, which is the whole reason the
 * material is glass and not a flat card.
 */
function Panel({
  judul,
  tanya,
  aksi,
  children,
  className,
  tone = 'plain',
}: {
  judul: string
  tanya: string
  aksi?: React.ReactNode
  children: React.ReactNode
  className?: string
  tone?: 'plain' | 'warn'
}) {
  return (
    <section className={cx('panel spot group overflow-hidden', className)}>
      <div
        className={cx(
          'relative flex flex-wrap items-start justify-between gap-x-3 gap-y-1 border-b px-4 py-3 sm:px-5',
          tone === 'warn'
            ? 'border-warnLine/50 bg-gradient-to-r from-warnSoft/60 to-transparent'
            : 'border-white/[0.06]',
        )}
      >
        <div className="min-w-0">
          <h2 className="text-[13.5px] font-bold tracking-[-0.01em] text-ink">{judul}</h2>
          <p className="mt-0.5 max-w-[52ch] text-[11.5px] leading-snug text-muted">{tanya}</p>
        </div>
        {aksi}
      </div>
      <div className="relative px-4 py-3.5 sm:px-5">{children}</div>
    </section>
  )
}

/** A KPI tile. The number is the only large type; everything else supports it. */
function Stat({
  label,
  value,
  note,
  icon,
  accent,
}: {
  label: string
  value: string
  note: string
  icon: React.ReactNode
  accent: 'blue' | 'iris' | 'mint'
}) {
  const ring = {
    blue: 'border-accentLine/60 hover:border-accentLine',
    iris: 'border-irisLine/60 hover:border-irisLine',
    mint: 'border-mintLine/60 hover:border-mintLine',
  }[accent]
  const glyph = {
    blue: 'bg-accentSoft text-accentStrong',
    iris: 'bg-irisSoft text-irisDeep',
    mint: 'bg-mintSoft text-mintDeep',
  }[accent]

  return (
    <div
      className={cx(
        'spot group relative overflow-hidden rounded-card border bg-surface/45 px-3.5 py-3 backdrop-blur-md',
        'transition-[border-color,box-shadow,transform] duration-300 ease-settle',
        'hover:-translate-y-0.5 hover:shadow-pop',
        ring,
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <p className="font-mono text-[9px] font-semibold uppercase tracking-[0.11em] text-faint">
          {label}
        </p>
        <span className={cx('grid h-6 w-6 place-items-center rounded-md', glyph)}>{icon}</span>
      </div>
      <p className="tnum mt-2 text-[22px] font-bold leading-none tracking-[-0.02em] text-ink">
        {value}
      </p>
      <p className="mt-1.5 text-[10.5px] leading-tight text-muted">{note}</p>
    </div>
  )
}

/**
 * Monitoring view over the whole register. Every number is a direct count from
 * the store, sorted so the contract with the least room comes first: the page
 * answers one question, which contracts are nearly out of slots.
 */
export default function Dashboard() {
  const [data, setData] = useState<Overview | null>(null)
  const [trend, setTrend] = useState<Trend | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const navigate = useNavigate()

  const load = useCallback(() => {
    setLoading(true)
    setError(null)
    Promise.all([api.overview(), api.trend(6)])
      .then(([o, t]) => {
        setData(o)
        setTrend(t)
      })
      .catch((e) => setError(e instanceof ApiError ? e.message : 'Ringkasan slot gagal dimuat.'))
      .finally(() => setLoading(false))
  }, [])

  useEffect(load, [load])

  const s = data?.stats
  const persen = s && s.totalKuota > 0 ? Math.round((s.totalTerpakai / s.totalKuota) * 100) : 0
  const negatif = Boolean(s && s.totalSisa < 0)

  /* Quota split per tema, straight from the same tree the list renders. */
  const slicesTema =
    data?.tema.map((t, i) => ({
      nama: t.nama,
      nilai: t.kuota,
      warna: SERI_WARNA[i % SERI_WARNA.length],
    })) ?? []

  /* Usage split per jenis slot: the answer to "which kind of content eats the
     quota", which the tema view cannot show because one tema mixes several. */
  const perJenis = new Map<string, number>()
  for (const t of data?.tema ?? [])
    for (const k of t.kontrak)
      for (const i of k.items) {
        const kunci = i.jenisNama || 'Tanpa jenis'
        perJenis.set(kunci, (perJenis.get(kunci) ?? 0) + i.terpakai)
      }
  const slicesJenis = [...perJenis.entries()]
    .filter(([, v]) => v > 0)
    .sort((a, b) => b[1] - a[1])
    .map(([nama, nilai], i) => ({ nama, nilai, warna: SERI_WARNA[i % SERI_WARNA.length] }))

  /* The five contracts with the least room, since that is what needs a decision. */
  const tersempit =
    data?.tema
      .flatMap((t, i) =>
        t.kontrak.map((k) => ({
          id: k.id,
          nama: k.mediaNama,
          sisa: k.sisa,
          kuota: k.kuota,
          warna: SERI_WARNA[i % SERI_WARNA.length],
        })),
      )
      .sort((a, b) => a.sisa - b.sisa)
      .slice(0, 5) ?? []

  /* One row per media name, because the same outlet can hold a contract in
     several temas and only the sum answers "which outlet eats the budget". */
  const perMedia = new Map<string, MediaInsightRow>()
  for (const t of data?.tema ?? [])
    for (const k of t.kontrak) {
      const ada = perMedia.get(k.mediaNama)
      if (ada) {
        ada.kuota += k.kuota
        ada.terpakai += k.terpakai
        ada.sisa += k.sisa
        ada.kontrak += 1
        if (!ada.tema.includes(t.nama)) ada.tema.push(t.nama)
      } else {
        perMedia.set(k.mediaNama, {
          nama: k.mediaNama,
          kuota: k.kuota,
          terpakai: k.terpakai,
          sisa: k.sisa,
          kontrak: 1,
          tema: [t.nama],
        })
      }
    }
  const insightMedia = [...perMedia.values()]

  return (
    <>
      <PageHead
        kicker="Dashboard"
        title="Pantau sisa slot"
        intro="Sisa slot seluruh kontrak per tema, diurutkan dari yang paling sempit. Angka mengikuti pemakaian yang sudah tercatat, jadi tidak perlu dihitung ulang."
        actions={
          <>
            <Button variant="outline" onClick={() => navigate('/kontrak')}>
              Buka daftar kontrak
            </Button>
            <Button variant="primary" onClick={() => navigate('/rekap')}>
              Susun rekap
            </Button>
          </>
        }
      />

      {loading && (
        <div className="mx-auto max-w-[1400px] px-4 py-6 sm:px-6">
          <div className="panel px-4 py-2 sm:px-5">
            <LoadingRows rows={6} />
          </div>
        </div>
      )}

      {!loading && error && (
        <div className="mx-auto max-w-[1400px] px-4 py-6 sm:px-6">
          <ErrorState message={error} onRetry={load} />
        </div>
      )}

      {!loading && !error && data && data.stats.kontrak === 0 && (
        <div className="mx-auto max-w-[1400px] px-4 py-6 sm:px-6">
          <EmptyState
            title="Belum ada kontrak untuk dipantau"
            body="Dashboard menghitung sisa slot dari kontrak dan item slot yang sudah dibuat. Tambahkan kontrak pertama, lalu angka di sini terisi sendiri."
            action={<Button variant="primary" onClick={() => navigate('/kontrak')}>Tambah kontrak</Button>}
          />
        </div>
      )}

      {!loading && !error && data && s && data.stats.kontrak > 0 && (
        <div className="mx-auto max-w-[1400px] px-4 py-5 sm:px-6">
          <Reveal className="space-y-4" y={14} stagger={0.05}>
            {/* ------------------------------------------------------------ hero
                The one number the admin opens the page to read, on the largest
                slab of glass in the product, with the quota bar running under
                it. The hand-drawn underline is the only ink on the page — it
                says "this figure, not the others". */}
            <section className="sweep spot relative overflow-hidden rounded-xl2 border border-glassLine bg-glass shadow-glassLift backdrop-blur-2xl">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-gradient-to-br from-accentSoft/70 via-transparent to-irisSoft/60"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -left-24 -top-32 h-[420px] w-[420px] rounded-full bg-[radial-gradient(closest-side,rgba(37,99,235,0.30),transparent)] blur-2xl"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -right-28 top-0 h-[380px] w-[380px] rounded-full bg-[radial-gradient(closest-side,rgba(123,107,240,0.24),transparent)] blur-2xl"
              />
              {/* The lit top edge of the slab. */}
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/30 to-transparent"
              />

              <div className="relative grid gap-6 px-5 py-5 sm:px-7 sm:py-6 lg:grid-cols-[minmax(0,1fr)_330px] lg:items-center">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-accentLine/70 bg-accentSoft/80 px-2.5 py-1 font-mono text-[9.5px] font-semibold uppercase tracking-[0.13em] text-accentStrong">
                      <span
                        aria-hidden="true"
                        className="h-1.5 w-1.5 animate-breathe rounded-full bg-accentStrong"
                      />
                      Sisa slot
                    </span>
                    <span className="font-mono text-[10px] uppercase tracking-[0.1em] text-faint">
                      per {tanggalPendek(data.today)}
                    </span>
                  </div>

                  <div className="mt-3.5 flex flex-wrap items-end gap-x-4 gap-y-1.5">
                    <p
                      className={cx(
                        'tnum text-[52px] font-bold leading-[0.92] tracking-[-0.05em] sm:text-[64px]',
                        negatif ? 'text-bad' : 'text-ink',
                      )}
                    >
                      <Highlight
                        type="underline"
                        color={negatif ? '#FFA198' : '#6E9CFF'}
                        strokeWidth={2.4}
                        padding={2}
                      >
                        {angka(s.totalSisa)}
                      </Highlight>
                    </p>
                    <div className="pb-1.5">
                      <p className="text-[12.5px] font-medium leading-snug text-muted">
                        {negatif ? 'melebihi kuota' : 'slot belum terpakai'}
                      </p>
                      <p className="tnum mt-0.5 font-mono text-[11px] leading-snug text-faint">
                        {angka(s.totalTerpakai)} dari {angka(s.totalKuota)} terpakai
                      </p>
                    </div>
                  </div>

                  <div className="mt-5 max-w-[460px]">
                    <QuotaBar
                      terpakai={s.totalTerpakai}
                      kuota={s.totalKuota}
                      h="h-2.5"
                      className="bg-gradient-to-r from-[#4A79F0] via-iris to-mint shadow-[0_0_16px_-2px_rgba(74,121,240,0.7)]"
                      label={`${persen} persen kuota terpakai`}
                    />
                    <div className="mt-2 flex items-baseline justify-between gap-3">
                      <p className="font-mono text-[11px] tabular-nums text-muted">
                        <span className="text-[13px] font-semibold text-ink">{persen}%</span> kuota
                        terpakai
                      </p>
                      {negatif && (
                        <p className="inline-flex items-center gap-1 text-[11px] font-semibold text-bad">
                          <CircleAlert size={12} aria-hidden="true" />
                          kelebihan {angka(Math.abs(s.totalSisa))} slot
                        </p>
                      )}
                    </div>
                  </div>
                </div>

                <dl className="grid grid-cols-3 gap-2.5 lg:grid-cols-1">
                  <Stat
                    label="Kontrak"
                    value={angka(s.kontrak)}
                    note={`${angka(s.kontrakAktif)} aktif sekarang`}
                    accent="blue"
                    icon={<TrendingUp size={12} aria-hidden="true" />}
                  />
                  <Stat
                    label="Kuota"
                    value={angka(s.totalKuota)}
                    note="slot yang dikelola"
                    accent="iris"
                    icon={<FileWarning size={12} aria-hidden="true" />}
                  />
                  <Stat
                    label="Tuntas"
                    value={`${angka(s.itemSelesai)}/${angka(s.itemTotal)}`}
                    note="item selesai"
                    accent="mint"
                    icon={<Clock3 size={12} aria-hidden="true" />}
                  />
                </dl>
              </div>
            </section>

            {/* ---------------------------------------------------------- charts
                Charts come before the tables: they show the direction of
                travel, the tables below answer "which contract, exactly". */}
            <div className="grid gap-4 lg:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]">
              <Panel
                judul="Pemakaian slot per bulan"
                tanya="Berapa banyak kuota yang sudah terserap sampai bulan itu, per tema."
                aksi={
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.07] bg-white/[0.03] px-2 py-1 font-mono text-[9.5px] uppercase tracking-[0.1em] text-faint">
                    <span aria-hidden="true" className="h-1 w-1 rounded-full bg-accentStrong" />
                    kumulatif 6 bulan
                  </span>
                }
              >
                {trend ? (
                  <LineChart
                    months={trend.months}
                    series={trend.tema.map((t, i) => ({
                      nama: t.nama,
                      warna: SERI_WARNA[i % SERI_WARNA.length],
                      points: t.points.map((p) => p.terpakai),
                    }))}
                    batas={trend.totalKuota}
                    batasLabel={`kuota ${angka(trend.totalKuota)}`}
                    tinggi={252}
                  />
                ) : (
                  <LoadingRows rows={3} />
                )}
              </Panel>

              <Panel
                judul="Komposisi kuota per tema"
                tanya="Seberapa besar porsi tiap tema dari seluruh slot yang dikelola."
              >
                <DonutChart slices={slicesTema} total={s.totalKuota} />
              </Panel>
            </div>

            <div className="grid gap-4 lg:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]">
              <Panel
                judul="Dipakaikan dan dikembalikan"
                tanya="Selisih dua batang ini yang mengubah sisa slot tiap bulan."
              >
                {trend ? <BarChart data={trend.aktivitas} /> : <LoadingRows rows={3} />}
              </Panel>

              <Panel
                judul="Jenis slot yang paling banyak terpakai"
                tanya="Jenis konten mana yang menyerap kuota terbanyak sejauh ini."
              >
                {slicesJenis.length > 0 ? (
                  <DonutChart
                    slices={slicesJenis}
                    total={slicesJenis.reduce((a, b) => a + b.nilai, 0)}
                    satuan="terpakai"
                  />
                ) : (
                  <div className="flex flex-col items-center gap-2 px-1 py-3 text-center">
                    <OrbitMotion className="h-12 w-12 opacity-60" />
                    <p className="max-w-[34ch] text-[12px] leading-relaxed text-muted">
                      Belum ada slot yang tercatat terpakai, jadi komposisi jenis belum bisa
                      dibaca. Catat pemakaian pertama lewat tombol minus satu di halaman kontrak.
                    </p>
                  </div>
                )}
              </Panel>
            </div>

            <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]">
              <Panel
                judul="Kontrak dengan sisa paling sempit"
                tanya="Lima kontrak yang paling dekat kehabisan slot, perlu diputuskan lebih dulu."
                aksi={
                  <Link
                    to="/kontrak"
                    className="group inline-flex items-center gap-1 rounded text-[11px] font-semibold text-accentStrong transition-colors hover:text-accentDeep"
                  >
                    Semua
                    <ArrowUpRight
                      size={12}
                      className="transition-transform duration-200 ease-settle group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
                      aria-hidden="true"
                    />
                  </Link>
                }
              >
                <SisaBars rows={tersempit} />
              </Panel>

              {/* ------------------------------------------------- waiting-for-proof
                  The only warn-toned slab on the page: an evidence gap is the
                  one thing here that can lose a slot permanently. */}
              <section className="panel spot overflow-hidden">
                <div className="relative flex items-start justify-between gap-2 border-b border-warnLine/50 bg-gradient-to-r from-warnSoft/70 to-transparent px-4 py-3 sm:px-5">
                  <div>
                    <h2 className="flex items-center gap-1.5 text-[13.5px] font-bold tracking-[-0.01em] text-ink">
                      <CircleAlert size={13} className="text-warn" aria-hidden="true" />
                      Menunggu bukti
                    </h2>
                    <p className="mt-0.5 text-[11.5px] leading-snug text-muted">
                      Pemakaian yang sudah tercatat tapi tautannya belum diisi.
                    </p>
                  </div>
                  <span className="tnum shrink-0 rounded-full border border-warnLine bg-warnSoft px-2 py-[3px] font-mono text-[10px] font-semibold text-warnText">
                    {data.pendingEvidence.length}
                  </span>
                </div>
                {data.pendingEvidence.length > 0 ? (
                  <ul className="divide-y divide-white/[0.05]">
                    {data.pendingEvidence.map((row) => (
                      <li key={row.id}>
                        <Link
                          to={`/kontrak/${row.contractId}`}
                          className="group flex min-h-11 flex-wrap items-baseline gap-x-2 gap-y-0.5 px-4 py-3 transition-colors hover:bg-white/[0.035] sm:px-5"
                        >
                          <span className="min-w-0 flex-1 truncate text-[12.5px] font-semibold text-ink group-hover:text-accentDeep">
                            {row.mediaNama} · {row.judul || row.itemDeskripsi}
                          </span>
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-warn">
                            <Clock3 size={10} aria-hidden="true" />
                            Menunggu
                          </span>
                          <span className="w-full truncate font-mono text-[10.5px] text-faint">
                            {row.temaNama} · {row.itemDeskripsi} · {row.oleh} ·{' '}
                            {tanggalPendek(row.tanggal)}
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="px-4 py-3 text-[12px] text-muted sm:px-5">
                    Tidak ada pemakaian yang menunggu bukti.
                  </p>
                )}
              </section>
            </div>

            <Panel
              judul="Insight per media"
              tanya="Media mana yang paling cepat menyerap kuota, dan mana yang masih longgar."
              aksi={
                <span className="font-mono text-[10px] uppercase tracking-[0.1em] text-faint">
                  {insightMedia.length} media
                </span>
              }
            >
              <InsightMedia rows={insightMedia} />
            </Panel>

            {/* ----------------------------------------------------------- tema
                The register itself, one tinted block per tema. The wash on each
                header is that tema's own hue, so the block reads as belonging to
                the colour used in every chart above. */}
            <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_318px]">
              <div className="space-y-4">
                {data.tema.map((t, i) => {
                  const tone = toneFor(i)
                  const tpersen = t.kuota > 0 ? Math.round((t.terpakai / t.kuota) * 100) : 0
                  return (
                    <section
                      key={t.id}
                      className="panel spot overflow-hidden transition-shadow duration-300 hover:shadow-pop"
                    >
                      <div
                        className={cx(
                          'relative flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5 border-b border-white/[0.06] px-4 py-2.5',
                          tone.soft,
                        )}
                      >
                        <div className="flex min-w-0 items-center gap-2">
                          <span aria-hidden="true" className={cx('h-2 w-2 rounded-sm', tone.dot)} />
                          <h3 className="truncate text-[13px] font-bold text-ink">{t.nama}</h3>
                          <span className="shrink-0 rounded-full border border-white/[0.07] bg-black/20 px-1.5 py-px font-mono text-[9.5px] text-muted">
                            {t.kontrak.length} kontrak
                          </span>
                        </div>
                        <p className="tnum font-mono text-[11px] text-muted">
                          <span className="text-[13px] font-bold text-ink">{angka(t.sisa)}</span>
                          <span className="text-faint"> / {angka(t.kuota)} sisa</span>
                        </p>
                      </div>

                      <div className="px-4 pt-2.5">
                        <QuotaBar
                          terpakai={t.terpakai}
                          kuota={t.kuota}
                          h="h-1.5"
                          className={tone.bar}
                          label={`${tpersen} persen kuota ${t.nama} terpakai`}
                        />
                      </div>

                      <ul className="divide-y divide-white/[0.05] px-1 pb-1">
                        {t.kontrak.map((k) => (
                          <li key={k.id}>
                            <Link
                              to={`/kontrak/${k.id}`}
                              className="group flex min-h-11 flex-wrap items-center gap-x-2.5 gap-y-1 rounded-lg px-3 py-2.5 transition-colors hover:bg-white/[0.04]"
                            >
                              <span className="min-w-0 flex-1">
                                <span className="block truncate text-[12.5px] font-semibold text-ink group-hover:text-accentDeep">
                                  {k.mediaNama}
                                </span>
                                <span className="mt-0.5 block truncate font-mono text-[10.5px] text-faint">
                                  {k.nomor || 'tanpa nomor'} · {k.items.length} item
                                </span>
                              </span>
                              <StatusMark status={k.status} />
                              <span className="w-[74px] shrink-0 text-right">
                                <SisaNumber sisa={k.sisa} />
                                <span className="mt-0.5 block font-mono text-[9.5px] text-faint">
                                  dari {angka(k.kuota)}
                                </span>
                              </span>
                              <ArrowUpRight
                                size={13}
                                className="shrink-0 text-faint transition-all duration-200 ease-settle group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-accentStrong"
                                aria-hidden="true"
                              />
                            </Link>
                          </li>
                        ))}
                      </ul>
                    </section>
                  )
                })}
              </div>

              {/* ------------------------------------------------------ right rail
                  The two lists that need action, not reading: over-quota and
                  exhausted. Each row links straight to the contract. */}
              <div className="space-y-4 lg:sticky lg:top-6">
                <section className="panel spot overflow-hidden">
                  <div className="border-b border-white/[0.06] px-4 py-3">
                    <h2 className="text-[13px] font-bold tracking-[-0.01em] text-ink">
                      Perlu tindakan
                    </h2>
                    <p className="mt-0.5 text-[11px] leading-snug text-muted">
                      Kontrak yang sudah lewat kuota atau tepat habis.
                    </p>
                  </div>
                  {data.over.length === 0 && data.exhausted.length === 0 ? (
                    <div className="flex flex-col items-center gap-2 px-4 py-7 text-center">
                      <span className="grid h-10 w-10 place-items-center rounded-full border border-mintLine bg-mintSoft">
                        <TrendingUp size={16} className="text-mintDeep" aria-hidden="true" />
                      </span>
                      <p className="text-[12.5px] font-semibold text-ink">Semua masih longgar</p>
                      <p className="max-w-[28ch] text-[11.5px] leading-relaxed text-muted">
                        Tidak ada kontrak yang lewat kuota maupun habis.
                      </p>
                    </div>
                  ) : (
                    <ul className="divide-y divide-white/[0.05]">
                      {data.over.map((i) => (
                        <li key={i.id}>
                          <Link
                            to={`/kontrak/${i.kontrakId}`}
                            className="flex min-h-11 flex-wrap items-baseline gap-x-2 gap-y-0.5 px-4 py-2.5 transition-colors hover:bg-white/[0.04]"
                          >
                            <span className="w-full truncate text-[12px] font-semibold text-ink">
                              {i.mediaNama}
                            </span>
                            <span className="min-w-0 flex-1 truncate text-[11px] text-muted">
                              {i.deskripsi}
                            </span>
                            <span className="tnum font-mono text-[10.5px] font-semibold text-bad">
                              lewat {angka(i.terpakai - i.kuota)}
                            </span>
                          </Link>
                        </li>
                      ))}
                      {data.exhausted.map((i) => (
                        <li key={i.id}>
                          <Link
                            to={`/kontrak/${i.kontrakId}`}
                            className="flex min-h-11 flex-wrap items-baseline gap-x-2 gap-y-0.5 px-4 py-2.5 transition-colors hover:bg-white/[0.04]"
                          >
                            <span className="w-full truncate text-[12px] font-semibold text-ink">
                              {i.mediaNama}
                            </span>
                            <span className="min-w-0 flex-1 truncate text-[11px] text-muted">
                              {i.deskripsi}
                            </span>
                            <span className="font-mono text-[10.5px] font-semibold text-warn">
                              habis
                            </span>
                          </Link>
                        </li>
                      ))}
                    </ul>
                  )}
                </section>
              </div>
            </div>
          </Reveal>
        </div>
      )}
    </>
  )
}