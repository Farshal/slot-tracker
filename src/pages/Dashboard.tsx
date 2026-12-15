import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ApiError, api } from '../lib/api'
import { angka, labelSisaHari, tanggalPendek } from '../lib/format'
import type { Overview, Trend } from '../lib/types'
import { PageHead } from '../components/Shell'
import { QuotaBar, toneFor } from '../components/SisaDashboard'
import { BarChart, DonutChart, LineChart, SERI_WARNA, SisaBars } from '../components/charts'
import { InsightMedia, type MediaInsightRow } from '../components/InsightMedia'
import {
  Button, EmptyState, ErrorState, LoadingRows, SisaNumber, StatusMark, cx,
} from '../components/ui'

/** One panel with a question as its title, so the reader knows what the chart
 *  answers before looking at the shape. */
function Panel({
  judul,
  tanya,
  aksi,
  children,
}: {
  judul: string
  tanya: string
  aksi?: React.ReactNode
  children: React.ReactNode
}) {
  return (
    <section className="panel overflow-hidden">
      <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1 border-b border-lineSoft px-4 py-3 sm:px-5">
        <div className="min-w-0">
          <h2 className="text-[13.5px] font-bold tracking-[-0.01em] text-ink">{judul}</h2>
          <p className="mt-0.5 text-[11.5px] leading-snug text-muted">{tanya}</p>
        </div>
        {aksi}
      </div>
      <div className="px-4 py-3.5 sm:px-5">{children}</div>
    </section>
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
        <div className="mx-auto max-w-[1360px] px-4 py-6 sm:px-6">
          <div className="panel px-4 py-2 sm:px-5">
            <LoadingRows rows={6} />
          </div>
        </div>
      )}

      {!loading && error && (
        <div className="mx-auto max-w-[1360px] px-4 py-6 sm:px-6">
          <ErrorState message={error} onRetry={load} />
        </div>
      )}

      {!loading && !error && data && data.stats.kontrak === 0 && (
        <div className="mx-auto max-w-[1360px] px-4 py-6 sm:px-6">
          <EmptyState
            title="Belum ada kontrak untuk dipantau"
            body="Dashboard menghitung sisa slot dari kontrak dan item slot yang sudah dibuat. Tambahkan kontrak pertama, lalu angka di sini terisi sendiri."
            action={<Button variant="primary" onClick={() => navigate('/kontrak')}>Tambah kontrak</Button>}
          />
        </div>
      )}

      {!loading && !error && data && s && data.stats.kontrak > 0 && (
        <div className="mx-auto max-w-[1360px] space-y-4 px-4 py-5 sm:px-6">
          {/* Total first: it is the number the admin opens this page to read. */}
          <section className="relative overflow-hidden rounded-xl2 border border-accentLine bg-gradient-to-br from-accentSoft via-[#131C2C] to-irisSoft px-5 py-5 shadow-soft sm:px-6 sm:py-6">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -right-16 -top-20 h-64 w-64 rounded-full bg-[radial-gradient(closest-side,rgba(37,99,235,0.22),rgba(37,99,235,0))]"
            />
            <div className="relative grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] lg:items-center">
              <div>
                <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-accentDeep">
                  Sisa slot seluruh kontrak
                </p>
                <div className="mt-2 flex flex-wrap items-end gap-x-3 gap-y-1">
                  <p
                    className={cx(
                      'tnum text-[46px] font-bold leading-none tracking-[-0.045em] sm:text-[56px]',
                      negatif ? 'text-bad' : 'text-ink',
                    )}
                  >
                    {angka(s.totalSisa)}
                  </p>
                  <p className="pb-1.5 text-[12px] leading-snug text-muted">
                    {negatif ? 'melebihi kuota' : 'slot belum terpakai'}
                    <br />
                    {angka(s.totalTerpakai)} dari {angka(s.totalKuota)} slot terpakai
                  </p>
                </div>
                <div className="mt-4 max-w-[420px]">
                  <QuotaBar
                    terpakai={s.totalTerpakai}
                    kuota={s.totalKuota}
                    h="h-2"
                    className="bg-gradient-to-r from-[#4A79F0] via-iris to-mint"
                    label={`${persen} persen kuota terpakai`}
                  />
                  <p className="mt-2 font-mono text-[11px] tabular-nums text-muted">
                    {persen}% kuota terpakai
                  </p>
                </div>
              </div>

              <dl className="grid grid-cols-3 gap-2.5">
                <div className="rounded-card border border-accentLine bg-surface/90 px-3 py-2.5">
                  <dt className="font-mono text-[9px] font-semibold uppercase tracking-[0.1em] text-faint">
                    Kontrak
                  </dt>
                  <dd className="tnum mt-1 text-[19px] font-bold leading-none text-ink">
                    {angka(s.kontrak)}
                  </dd>
                  <p className="mt-1 text-[10.5px] leading-tight text-muted">
                    {angka(s.kontrakAktif)} aktif
                  </p>
                </div>
                <div className="rounded-card border border-irisLine bg-surface/90 px-3 py-2.5">
                  <dt className="font-mono text-[9px] font-semibold uppercase tracking-[0.1em] text-faint">
                    Kuota
                  </dt>
                  <dd className="tnum mt-1 text-[19px] font-bold leading-none text-ink">
                    {angka(s.totalKuota)}
                  </dd>
                  <p className="mt-1 text-[10.5px] leading-tight text-muted">slot</p>
                </div>
                <div className="rounded-card border border-mintLine bg-surface/90 px-3 py-2.5">
                  <dt className="font-mono text-[9px] font-semibold uppercase tracking-[0.1em] text-faint">
                    Tuntas
                  </dt>
                  <dd className="tnum mt-1 text-[19px] font-bold leading-none text-ink">
                    {angka(s.itemSelesai)}/{angka(s.itemTotal)}
                  </dd>
                  <p className="mt-1 text-[10.5px] leading-tight text-muted">item</p>
                </div>
              </dl>
            </div>
          </section>

          {/* Charts come before the tables: they show the direction of travel,
              the tables below answer "which contract, exactly". */}
          <div className="grid gap-4 lg:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]">
            <Panel
              judul="Pemakaian slot per bulan"
              tanya="Berapa banyak kuota yang sudah terserap sampai bulan itu, per tema."
              aksi={
                <span className="font-mono text-[10px] uppercase tracking-[0.1em] text-faint">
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
              {trend ? (
                <BarChart data={trend.aktivitas} />
              ) : (
                <LoadingRows rows={3} />
              )}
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
                <p className="px-1 py-3 text-[12px] leading-relaxed text-muted">
                  Belum ada slot yang tercatat terpakai, jadi komposisi jenis belum bisa dibaca.
                  Catat pemakaian pertama lewat tombol minus satu di halaman kontrak.
                </p>
              )}
            </Panel>
          </div>

          <div className="grid gap-4 lg:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]">
            <Panel
              judul="Kontrak dengan sisa paling sempit"
              tanya="Lima kontrak yang paling dekat kehabisan slot, perlu diputuskan lebih dulu."
            >
              <SisaBars rows={tersempit} />
            </Panel>

            <section className="panel overflow-hidden">
              <div className="border-b border-lineSoft bg-gradient-to-r from-warnSoft via-[#1F1B12] to-surface px-4 py-3">
                <h2 className="text-[13px] font-bold tracking-[-0.01em] text-ink">
                  Hampir berakhir
                </h2>
                <p className="mt-0.5 text-[11.5px] text-muted">
                  Kontrak yang berakhir dalam tujuh hari.
                </p>
              </div>
              {data.nearing.length === 0 ? (
                <p className="px-4 py-4 text-[12px] leading-relaxed text-muted">
                  Tidak ada kontrak yang berakhir dalam tujuh hari ke depan.
                </p>
              ) : (
                <ul className="divide-y divide-lineSoft">
                  {data.nearing.map((k) => (
                    <li key={k.id}>
                      <Link
                        to={`/kontrak/${k.id}`}
                        className="flex min-h-11 flex-wrap items-baseline gap-x-2 gap-y-0.5 px-4 py-2.5 hover:bg-surfaceSoft"
                      >
                        <span className="min-w-0 flex-1 truncate text-[12.5px] font-semibold text-ink">
                          {k.mediaNama}
                        </span>
                        <span className="font-mono text-[10.5px] tabular-nums text-warn">
                          {labelSisaHari(k.sisaHari)}
                        </span>
                        <span className="w-full font-mono text-[10px] text-faint">
                          {k.temaNama} · {tanggalPendek(k.tglBerakhir)}
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>

          <section className="panel overflow-hidden">
              <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-lineSoft px-4 py-3 sm:px-5">
                <div>
                  <h2 className="text-[13.5px] font-bold text-ink">Menunggu bukti tayang</h2>
                  <p className="mt-0.5 text-[11.5px] text-muted">
                    Catatan pemakaian yang bisa dilengkapi nanti dengan tautan atau gambar.
                  </p>
                </div>
                <span className="rounded-full border border-warnLine bg-warnSoft px-2.5 py-1 font-mono text-[10.5px] font-semibold tabular-nums text-warnText">
                  {angka(data.pendingEvidence.length)} catatan
                </span>
              </div>
              {data.pendingEvidence.length > 0 ? (
                <ul className="divide-y divide-lineSoft">
                  {data.pendingEvidence.map((row) => (
                  <li key={row.id}>
                    <Link
                      to={`/kontrak/${row.contractId}`}
                      className="flex min-h-11 flex-wrap items-baseline gap-x-2 gap-y-0.5 px-4 py-3 hover:bg-surfaceSoft sm:px-5"
                    >
                      <span className="min-w-0 flex-1 truncate text-[12.5px] font-semibold text-ink">
                        {row.mediaNama} · {row.judul || row.itemDeskripsi}
                      </span>
                      <span className="text-[11px] font-semibold text-warn">Menunggu bukti</span>
                      <span className="w-full truncate font-mono text-[10.5px] text-faint">
                        {row.temaNama} · {row.itemDeskripsi} · {row.oleh} · {tanggalPendek(row.tanggal)}
                      </span>
                    </Link>
                  </li>
                  ))}
                </ul>
              ) : (
                <p className="px-4 py-3 text-[12px] text-muted sm:px-5">Tidak ada pemakaian yang menunggu bukti.</p>
              )}
          </section>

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

          <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_318px]">
            <div className="space-y-4">
              {data.tema.map((t, i) => {
                const tone = toneFor(i)
                const pct = t.kuota > 0 ? Math.round((t.terpakai / t.kuota) * 100) : 0
                const urut = [...t.kontrak].sort((a, b) => a.sisa - b.sisa)
                return (
                  <section key={t.id} className="panel overflow-hidden">
                    <div className={cx('border-b border-lineSoft px-4 py-3.5 sm:px-5', tone.soft)}>
                      <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
                        <span
                          aria-hidden="true"
                          className={cx('h-2 w-2 shrink-0 rounded-[2px]', tone.dot)}
                        />
                        <h2 className="min-w-0 flex-1 text-[14px] font-bold tracking-[-0.015em] text-ink">
                          {t.nama}
                        </h2>
                        <p className="tnum font-mono text-[11.5px] text-muted">
                          {angka(t.terpakai)}/{angka(t.kuota)} · {pct}%
                        </p>
                        <p className="flex items-baseline gap-1.5 text-[16px] leading-none">
                          <SisaNumber sisa={t.sisa} />
                          <span className="font-mono text-[9.5px] uppercase tracking-[0.1em] text-faint">
                            sisa
                          </span>
                        </p>
                      </div>
                      <div className="mt-2.5">
                        <QuotaBar
                          terpakai={t.terpakai}
                          kuota={t.kuota}
                          className={tone.bar}
                          label={`${t.nama}: ${pct} persen terpakai`}
                        />
                      </div>
                    </div>

                    {urut.length === 0 ? (
                      <p className="px-4 py-4 text-[12px] text-muted">
                        Tema ini belum punya kontrak aktif.
                      </p>
                    ) : (
                      <div>
                        <div className="hidden grid-cols-[minmax(0,1fr)_7rem_4.5rem_4rem] gap-3 border-b border-lineSoft px-4 py-1.5 font-mono text-[9.5px] font-semibold uppercase tracking-[0.1em] text-faint sm:grid sm:px-5">
                          <span>Media</span>
                          <span>Status</span>
                          <span className="text-right">Terpakai</span>
                          <span className="text-right">Sisa</span>
                        </div>
                        {urut.map((k) => (
                          <Link
                            key={k.id}
                            to={`/kontrak/${k.id}`}
                            className="group grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 border-b border-lineSoft px-4 py-2.5 transition-colors last:border-0 hover:bg-surfaceSoft sm:grid-cols-[minmax(0,1fr)_7rem_4.5rem_4rem] sm:px-5"
                          >
                            <div className="min-w-0">
                              <p className="truncate text-[13px] font-semibold text-ink transition-colors group-hover:text-accentStrong">
                                {k.mediaNama}
                              </p>
                              <p className="mt-0.5 truncate font-mono text-[10.5px] text-faint">
                                {k.nomor || 'tanpa nomor'} · {labelSisaHari(k.sisaHari)}
                              </p>
                            </div>
                            <div className="hidden sm:block">
                              <StatusMark status={k.status} />
                            </div>
                            <p className="tnum hidden text-right font-mono text-[11.5px] text-muted sm:block">
                              {angka(k.terpakai)}/{angka(k.kuota)}
                            </p>
                            <p className="text-right text-[15px] leading-none">
                              <SisaNumber sisa={k.sisa} />
                            </p>
                          </Link>
                        ))}
                      </div>
                    )}
                  </section>
                )
              })}
            </div>

            <div className="space-y-4 lg:sticky lg:top-20">
              {(data.over.length > 0 || data.exhausted.length > 0) && (
                <section className="panel overflow-hidden">
                  <div className="border-b border-lineSoft px-4 py-3">
                    <h2 className="text-[13px] font-bold tracking-[-0.01em] text-ink">
                      Slot bermasalah
                    </h2>
                  </div>
                  <ul className="divide-y divide-lineSoft">
                    {data.over.map((i) => (
                      <li key={i.id}>
                        <Link
                          to={`/kontrak/${i.kontrakId}`}
                          className="flex min-h-11 flex-wrap items-baseline gap-x-2 gap-y-0.5 px-4 py-2.5 hover:bg-surfaceSoft"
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
                          className="flex min-h-11 flex-wrap items-baseline gap-x-2 gap-y-0.5 px-4 py-2.5 hover:bg-surfaceSoft"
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
                </section>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  )
}
