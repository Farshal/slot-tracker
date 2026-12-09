import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ApiError, api } from '../lib/api'
import { angka, labelSisaHari, tanggalPendek, todayISO } from '../lib/format'
import type { Kontrak, Overview, TemaRingkas } from '../lib/types'
import { PageHead } from '../components/Shell'
import { SisaDashboard, QuotaBar, toneFor, type TemaTone } from '../components/SisaDashboard'
import {
  Button, Dialog, EmptyState, ErrorState, Field, Input, LoadingRows, Select,
  SisaNumber, StatusMark, Textarea, cx, useToast,
} from '../components/ui'

type Baris = Kontrak & { temaNama: string; temaId: string }

function sumUp(k: Kontrak[], pick: (x: Kontrak) => number) {
  return k.reduce((a, x) => a + pick(x), 0)
}

/* ------------------------------------------------------------------ filter */

type Filter = { tema: string; status: string; q: string }

function cocok(b: Baris, f: Filter): boolean {
  if (f.tema && b.temaId !== f.tema) return false
  if (f.status && b.status !== f.status) return false
  if (f.q) {
    const q = f.q.toLowerCase()
    const hay = `${b.mediaNama} ${b.nomor} ${b.items.map((i) => i.deskripsi).join(' ')}`.toLowerCase()
    if (!hay.includes(q)) return false
  }
  return true
}

/* --------------------------------------------------------------- attention */

function Perhatian({ o }: { o: Overview }) {
  /* The heading states how many items the list holds, so every item has to be
     rendered. Capping the rows silently dropped the rest and left the count
     describing work the admin could not see. */
  const total = o.nearing.length + o.over.length + o.exhausted.length
  if (total === 0) return null

  return (
    <div id="perlu-tindakan" className="panel scroll-mt-24 overflow-hidden">
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1 border-b border-lineSoft bg-gradient-to-r from-warnSoft/70 via-surface to-surface px-4 py-3.5 sm:px-5">
          <h2 className="text-[13.5px] font-bold tracking-[-0.01em] text-ink">Perlu tindakan</h2>
          <p className="text-[12px] text-muted">
            {total} hal menunggu keputusan admin. Urut dari yang paling mendesak.
          </p>
        </div>

        <ul className="divide-y divide-lineSoft">
          {o.nearing.map((k) => (
            <li key={k.id}>
              <Link
                to={`/kontrak/${k.id}`}
                className="flex min-h-11 flex-wrap items-center gap-x-3 gap-y-1 px-4 py-2.5 transition-colors hover:bg-surfaceSoft sm:px-5"
              >
                <span className="inline-flex items-center gap-1.5 text-[11.5px] font-semibold text-warn">
                  <span aria-hidden="true" className="h-[6px] w-[6px] rounded-[1px] bg-warn" />
                  Berakhir
                </span>
                <span className="text-[13px] font-medium text-ink underline decoration-line decoration-1 underline-offset-2">
                  {k.mediaNama}
                </span>
                <span className="text-[12px] text-muted">{k.temaNama}</span>
                <span className="ml-auto font-mono text-[11.5px] tabular-nums text-muted">
                  {labelSisaHari(k.sisaHari)} · {tanggalPendek(k.tglBerakhir)}
                </span>
              </Link>
            </li>
          ))}

          {o.over.map((i) => (
            <li key={i.id}>
              <Link
                to={`/kontrak/${i.kontrakId}`}
                className="flex min-h-11 flex-wrap items-center gap-x-3 gap-y-1 px-4 py-2.5 transition-colors hover:bg-surfaceSoft sm:px-5"
              >
                <span className="inline-flex items-center gap-1.5 text-[11.5px] font-semibold text-bad">
                  <span aria-hidden="true" className="h-[6px] w-[6px] rounded-[1px] bg-bad" />
                  Lewat kuota
                </span>
                <span className="text-[13px] font-medium text-ink underline decoration-line decoration-1 underline-offset-2">
                  {i.mediaNama}
                </span>
                <span className="truncate text-[12px] text-muted">{i.deskripsi}</span>
                <span className="ml-auto font-mono text-[11.5px] tabular-nums text-bad">
                  kuota {i.kuota}, terpakai {i.terpakai}
                </span>
              </Link>
            </li>
          ))}

          {o.exhausted.map((i) => (
            <li key={i.id}>
              <Link
                to={`/kontrak/${i.kontrakId}`}
                className="flex min-h-11 flex-wrap items-center gap-x-3 gap-y-1 px-4 py-2.5 transition-colors hover:bg-surfaceSoft sm:px-5"
              >
                <span className="inline-flex items-center gap-1.5 text-[11.5px] font-semibold text-warn">
                  <span aria-hidden="true" className="h-[6px] w-[6px] rounded-[1px] bg-warn" />
                  Slot habis
                </span>
                <span className="text-[13px] font-medium text-ink underline decoration-line decoration-1 underline-offset-2">
                  {i.mediaNama}
                </span>
                <span className="truncate text-[12px] text-muted">{i.deskripsi}</span>
                <span className="ml-auto font-mono text-[11.5px] tabular-nums text-muted">
                  kuota {i.kuota}
                </span>
              </Link>
            </li>
          ))}
        </ul>
    </div>
  )
}

/* ----------------------------------------------------------- tema sections */

function TemaBlock({ t, hue }: { t: TemaRingkas; hue: TemaTone }) {
  const pct = t.kuota > 0 ? Math.round((t.terpakai / t.kuota) * 100) : 0
  return (
    <section className="panel overflow-hidden">
      <div className={cx('flex flex-wrap items-baseline gap-x-3 gap-y-1 border-b border-lineSoft px-4 py-3.5 sm:px-5', hue.soft)}>
        <span aria-hidden="true" className={cx('h-2 w-2 shrink-0 rounded-[1px]', hue.dot)} />
        <h2 className="text-[14px] font-bold tracking-[-0.015em] text-ink">{t.nama}</h2>
        <p className="font-mono text-2xs uppercase tracking-[0.12em] text-faint">
          {t.kontrak.length} kontrak
        </p>
        <p className="ml-auto flex items-baseline gap-3.5 font-mono text-[11.5px] tabular-nums text-muted">
          <span>
            kuota <span className="font-medium text-ink">{angka(t.kuota)}</span>
          </span>
          <span>
            terpakai <span className="font-medium text-ink">{angka(t.terpakai)}</span>
          </span>
          <span>
            sisa{' '}
            <span className={t.sisa < 0 ? 'font-medium text-bad' : 'font-medium text-ink'}>
              {angka(t.sisa)}
            </span>
          </span>
        </p>
      </div>

      <div className="px-4 pb-3 pt-2.5 sm:px-5">
        <QuotaBar
          terpakai={t.terpakai}
          kuota={t.kuota}
          className={hue.bar}
          label={`${t.nama}: ${pct} persen terpakai, sisa ${angka(t.sisa)}`}
        />
      </div>

      <div>
        {t.kontrak.map((k) => (
          <Link
            key={k.id}
            to={`/kontrak/${k.id}`}
            className="group grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-1 border-b border-lineSoft px-4 py-3 transition-colors last:border-0 hover:bg-surfaceSoft sm:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)_auto_auto] sm:px-5"
          >
            <div className="min-w-0">
              <p className="truncate text-[13.5px] font-semibold text-ink transition-colors group-hover:text-accentStrong">
                {k.mediaNama}
              </p>
              <p className="mt-0.5 truncate font-mono text-[11px] text-faint">
                {k.nomor || 'tanpa nomor'} · {k.items.length} item
              </p>
              {/* Mobile loses the status column, so the state rides under the media name
                  instead of disappearing. */}
              <div className="mt-1.5 flex items-center gap-2 sm:hidden">
                <StatusMark status={k.status} />
                <span className="font-mono text-[10.5px] tabular-nums text-faint">
                  {labelSisaHari(k.sisaHari)}
                </span>
                <span className="font-mono text-[10.5px] tabular-nums text-faint">
                  {angka(k.terpakai)}/{angka(k.kuota)}
                </span>
              </div>
            </div>

            <div className="hidden min-w-0 sm:block">
              <StatusMark status={k.status} />
              <p className="mt-1 font-mono text-[11px] tabular-nums text-faint">
                {labelSisaHari(k.sisaHari)}
              </p>
            </div>

            <div className="hidden text-right sm:block">
              <p className="tnum font-mono text-[12px] font-medium text-ink">
                {angka(k.terpakai)}/{angka(k.kuota)}
              </p>
              <p className="font-mono text-[10px] uppercase tracking-[0.1em] text-faint">terpakai</p>
            </div>

            <div className="text-right">
              <p className="text-[16px] leading-none">
                <SisaNumber sisa={k.sisa} />
              </p>
              <p className="mt-1 font-mono text-[10px] uppercase tracking-[0.1em] text-faint">sisa</p>
            </div>
          </Link>
        ))}
      </div>
    </section>
  )
}

/* -------------------------------------------------------- form tambah kontrak */

type ItemDraft = { jenisSlotId: string; deskripsi: string; kuota: string }

function TambahKontrak({ onClose, onDone }: { onClose: () => void; onDone: () => void }) {
  const { push } = useToast()
  const [tema, setTema] = useState('')
  const [media, setMedia] = useState('')
  const [nomor, setNomor] = useState('')
  const [mulai, setMulai] = useState(todayISO())
  const [akhir, setAkhir] = useState('')
  const [nilai, setNilai] = useState('')
  const [catatan, setCatatan] = useState('')
  const [items, setItems] = useState<ItemDraft[]>([{ jenisSlotId: '', deskripsi: '', kuota: '1' }])
  const [master, setMaster] = useState<{ tema: { id: string; nama: string }[]; media: { id: string; nama: string }[]; jenisSlot: { id: string; nama: string }[] } | null>(null)
  const [err, setErr] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    api.master().then((m) => setMaster(m)).catch(() => setErr('Database tidak bisa dimuat.'))
  }, [])

  function setItem(i: number, patch: Partial<ItemDraft>) {
    setItems((prev) => prev.map((x, k) => (k === i ? { ...x, ...patch } : x)))
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (busy) return
    setErr(null)

    if (!tema || !media) return setErr('Pilih tema dan media lebih dulu.')
    if (!mulai) return setErr('Tanggal mulai wajib diisi.')
    if (akhir && akhir < mulai) return setErr('Tanggal berakhir tidak boleh sebelum tanggal mulai.')

    const bersih = items.filter((i) => i.deskripsi.trim() && Number(i.kuota) > 0)
    if (bersih.length === 0) return setErr('Isi minimal satu item slot dengan deskripsi dan kuota.')

    setBusy(true)
    try {
      await api.createKontrak({
        temaId: tema,
        mediaId: media,
        nomor: nomor.trim() || undefined,
        tglMulai: mulai,
        tglBerakhir: akhir || undefined,
        nilai: nilai.trim() ? Number(nilai) : null,
        catatan: catatan.trim(),
        items: bersih.map((i) => ({
          jenisSlotId: i.jenisSlotId || null,
          deskripsi: i.deskripsi.trim(),
          kuota: Number(i.kuota),
        })),
      })
      push('ok', 'Kontrak berhasil ditambahkan.')
      onDone()
    } catch (e2) {
      setErr(
        e2 instanceof ApiError && e2.status === 409
          ? 'Media ini sudah punya kontrak di tema yang sama. Satu media hanya boleh punya satu kontrak per tema.'
          : e2 instanceof ApiError
            ? e2.message
            : 'Kontrak gagal disimpan.'
      )
      setBusy(false)
    }
  }

  return (
    <Dialog
      open
      onClose={onClose}
      title="Tambah kontrak"
      description="Satu kontrak mewakili satu media di satu tema. Item slot diisi di bawah."
      width="lg"
      footer={
        <>
          <Button variant="quiet" onClick={onClose}>Batal</Button>
          <Button variant="primary" type="submit" form="kontrak-form" disabled={busy}>
            {busy ? 'Menyimpan' : 'Simpan kontrak'}
          </Button>
        </>
      }
    >
      <form id="kontrak-form" onSubmit={submit} className="space-y-4" noValidate>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Tema" htmlFor="k-tema">
            <Select id="k-tema" value={tema} onChange={(e) => setTema(e.target.value)} required>
              <option value="">Pilih tema</option>
              {master?.tema.map((t) => (
                <option key={t.id} value={t.id}>{t.nama}</option>
              ))}
            </Select>
          </Field>

          <Field label="Media" htmlFor="k-media">
            <Select id="k-media" value={media} onChange={(e) => setMedia(e.target.value)} required>
              <option value="">Pilih media</option>
              {master?.media.map((m) => (
                <option key={m.id} value={m.id}>{m.nama}</option>
              ))}
            </Select>
          </Field>

          <Field label="Nomor kontrak" htmlFor="k-nomor" hint="Boleh dikosongkan.">
            <Input id="k-nomor" value={nomor} onChange={(e) => setNomor(e.target.value)} placeholder="cth. 812/DDP/XI/2026" />
          </Field>

          <Field label="Nilai kontrak" htmlFor="k-nilai" hint="Rupiah, tanpa titik.">
            <Input id="k-nilai" inputMode="numeric" value={nilai} onChange={(e) => setNilai(e.target.value.replace(/[^\d]/g, ''))} placeholder="cth. 150000000" />
          </Field>

          <Field label="Tanggal mulai" htmlFor="k-mulai">
            <Input id="k-mulai" type="date" value={mulai} onChange={(e) => setMulai(e.target.value)} required />
          </Field>

          <Field label="Tanggal berakhir" htmlFor="k-akhir" hint="Peringatan muncul tujuh hari sebelum tanggal ini.">
            <Input id="k-akhir" type="date" value={akhir} onChange={(e) => setAkhir(e.target.value)} />
          </Field>
        </div>

        <Field label="Catatan" htmlFor="k-catatan">
          <Textarea id="k-catatan" rows={2} value={catatan} onChange={(e) => setCatatan(e.target.value)} placeholder="cth. Kontrak induk sudah ditandatangani, adendum menyusul." />
        </Field>

        <fieldset className="border-t border-lineSoft pt-4">
          <legend className="mb-2 font-mono text-2xs uppercase tracking-[0.12em] text-faint">
            Item slot
          </legend>

          <div className="mb-1.5 hidden grid-cols-[9rem_1fr_4.5rem] gap-2 font-mono text-2xs uppercase tracking-[0.1em] text-faint sm:grid sm:pl-0">
            <span>Jenis</span>
            <span>Deskripsi</span>
            <span className="text-right">Kuota</span>
          </div>

          <div className="space-y-2">
            {items.map((it, i) => (
              <div key={i} className="grid grid-cols-[1fr_4.5rem] gap-2 sm:grid-cols-[9rem_1fr_4.5rem]">
                <div className="col-span-2 grid grid-cols-[9rem_1fr] gap-2 sm:col-span-1 sm:contents">
                  <Select
                    aria-label={`Jenis slot item ${i + 1}`}
                    value={it.jenisSlotId}
                    onChange={(e) => setItem(i, { jenisSlotId: e.target.value })}
                  >
                    <option value="">Tanpa jenis</option>
                    {master?.jenisSlot.map((j) => (
                      <option key={j.id} value={j.id}>{j.nama}</option>
                    ))}
                  </Select>
                  <Input
                    aria-label={`Deskripsi item ${i + 1}`}
                    value={it.deskripsi}
                    onChange={(e) => setItem(i, { deskripsi: e.target.value })}
                    placeholder="cth. 5 Reels RTP @idxchannel"
                  />
                </div>
                <Input
                  aria-label={`Kuota item ${i + 1}`}
                  inputMode="numeric"
                  value={it.kuota}
                  onChange={(e) => setItem(i, { kuota: e.target.value.replace(/[^\d]/g, '') })}
                />
                <div className="col-span-2 flex justify-end sm:col-span-1 sm:items-center">
                  {items.length > 1 && (
                    <Button
                      variant="quiet"
                      size="sm"
                      onClick={() => setItems((p) => p.filter((_, k) => k !== i))}
                    >
                      Hapus
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </div>

          <Button
            variant="outline"
            size="sm"
            className="mt-2"
            onClick={() => setItems((p) => [...p, { jenisSlotId: '', deskripsi: '', kuota: '1' }])}
          >
            Tambah item
          </Button>
        </fieldset>

        {err && (
          <p role="alert" className="border border-bad/30 bg-badSoft px-3 py-2 text-[12.5px] leading-relaxed text-bad">
            {err}
          </p>
        )}
              </form>
    </Dialog>
  )
}

/* ------------------------------------------------------------------ page */

export default function KontrakPage() {
  const [data, setData] = useState<Overview | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [filter, setFilter] = useState<Filter>({ tema: '', status: '', q: '' })
  const [tambah, setTambah] = useState(false)
  const [arsipBusy, setArsipBusy] = useState<string | null>(null)
  const { push } = useToast()
  const navigate = useNavigate()

  /* Restoring is the counterpart of archiving. Without it an archived contract would be
     unreachable, which is worse than deleting it. */
  async function pulihkan(id: string, mediaNama: string) {
    if (arsipBusy) return
    setArsipBusy(id)
    try {
      await api.updateKontrak(id, { diarsipkan: false })
      push('ok', `Kontrak ${mediaNama} kembali ke daftar aktif.`)
      load()
    } catch (e) {
      push('bad', e instanceof ApiError ? e.message : 'Kontrak gagal dipulihkan.')
    } finally {
      setArsipBusy(null)
    }
  }

  const load = useCallback(() => {
    setLoading(true)
    setError(null)
    api
      .overview()
      .then((o) => setData(o))
      .catch((e) => setError(e instanceof ApiError ? e.message : 'Data kontrak gagal dimuat.'))
      .finally(() => setLoading(false))
  }, [])

  useEffect(load, [load])

  const baris = useMemo<Baris[]>(() => {
    if (!data) return []
    return data.tema.flatMap((t) =>
      t.kontrak.map((k) => ({ ...k, temaNama: t.nama, temaId: t.id }))
    )
  }, [data])

  const tersaring = useMemo(() => baris.filter((b) => cocok(b, filter)), [baris, filter])
  const aktifFilter = Boolean(filter.tema || filter.status || filter.q)

  const temaTampil = useMemo(() => {
    if (!data) return []
    return data.tema
      .map((t, i) => {
        const k = tersaring.filter((x) => x.temaId === t.id)
        return {
          ...t,
          hue: toneFor(i),
          kontrak: k,
          kuota: sumUp(k, (x) => x.kuota),
          terpakai: sumUp(k, (x) => x.terpakai),
          sisa: sumUp(k, (x) => x.sisa),
        }
      })
      .filter((t) => t.kontrak.length > 0)
  }, [data, tersaring])

  return (
    <>
      <PageHead
        kicker="Kontrak"
        title="Kontrak media"
        intro="Semua kontrak per tema, dengan sisa slot masing-masing. Buka satu kontrak untuk mencatat pemakaian."
        actions={
          <>
            <Button variant="outline" onClick={() => navigate('/rekap')}>
              Susun rekap
            </Button>
            <Button variant="primary" onClick={() => setTambah(true)}>
              Tambah kontrak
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

      {!loading && !error && data && (
        <div className="mx-auto max-w-[1400px] px-4 py-5 sm:px-6">
          <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,300px)_minmax(0,1fr)] xl:gap-5">
            <aside className="lg:sticky lg:top-[80px]">
              <SisaDashboard o={data} />
            </aside>

            <div className="min-w-0 space-y-4">
              <Perhatian o={data} />

            <div className="flex flex-col gap-2.5 rounded-card border border-line bg-surface px-3 py-3 shadow-soft sm:flex-row sm:items-center sm:px-4">
              <div className="flex flex-1 flex-wrap gap-2">
                <Select
                  aria-label="Saring berdasarkan tema"
                  value={filter.tema}
                  onChange={(e) => setFilter((f) => ({ ...f, tema: e.target.value }))}
                  className="max-w-[13rem]"
                >
                  <option value="">Semua tema</option>
                  {data.tema.map((t) => (
                    <option key={t.id} value={t.id}>{t.nama}</option>
                  ))}
                </Select>

                <Select
                  aria-label="Saring berdasarkan status"
                  value={filter.status}
                  onChange={(e) => setFilter((f) => ({ ...f, status: e.target.value }))}
                  className="max-w-[11rem]"
                >
                  <option value="">Semua status</option>
                  <option value="aktif">Aktif</option>
                  <option value="hampir-berakhir">Hampir berakhir</option>
                  <option value="berakhir">Berakhir</option>
                  <option value="akan-datang">Akan datang</option>
                  <option value="tanpa-tanggal">Tanpa tanggal</option>
                </Select>

                <Input
                  aria-label="Cari media atau item"
                  placeholder="Cari media atau item"
                  value={filter.q}
                  onChange={(e) => setFilter((f) => ({ ...f, q: e.target.value }))}
                  className="max-w-[18rem]"
                />
              </div>

              <p className="font-mono text-[11.5px] tabular-nums text-muted sm:pl-2">
                {tersaring.length} dari {baris.length} kontrak
                {aktifFilter && (
                  <>
                    {' · '}
                    <button
                      type="button"
                      onClick={() => setFilter({ tema: '', status: '', q: '' })}
                      className="font-semibold text-accentStrong underline decoration-1 underline-offset-2 hover:text-accentDeep"
                    >
                      bersihkan
                    </button>
                  </>
                )}
              </p>
            </div>

            {baris.length === 0 && (
              <div>
                <EmptyState
                  title="Belum ada kontrak"
                  body="Tambahkan kontrak pertama dengan memilih tema, media, dan item slotnya. Setelah itu sisa slot bisa dicatat per pemakaian."
                  action={<Button variant="primary" onClick={() => setTambah(true)}>Tambah kontrak</Button>}
                />
              </div>
            )}

            {baris.length > 0 && tersaring.length === 0 && (
              <div>
                <EmptyState
                  title="Tidak ada kontrak yang cocok"
                  body="Kata kunci dan saringan yang dipilih tidak menemukan kontrak. Longgarkan saringan atau bersihkan untuk melihat semuanya."
                  action={
                    <Button variant="outline" onClick={() => setFilter({ tema: '', status: '', q: '' })}>
                      Bersihkan saringan
                    </Button>
                  }
                />
              </div>
            )}

            <div id="daftar-kontrak" className="scroll-mt-24 space-y-4">
              {temaTampil.map((t) => (
                <TemaBlock key={t.id} t={t} hue={t.hue} />
              ))}
            </div>

            {data && data.arsip.length > 0 && (
              <section className="mt-8 overflow-hidden rounded-card border border-line bg-surface shadow-soft">
                <div className="flex flex-wrap items-baseline gap-x-3 border-b border-lineSoft bg-surfaceSoft px-4 py-3.5 sm:px-5">
                  <h2 className="text-[14px] font-bold tracking-[-0.015em] text-ink">Kontrak diarsipkan</h2>
                  <p className="font-mono text-2xs uppercase tracking-[0.12em] text-faint">
                    {data.arsip.length} kontrak
                  </p>
                </div>
                <p className="max-w-[68ch] px-4 pt-3 text-[12.5px] leading-relaxed text-muted sm:px-5">
                  Kontrak ini keluar dari rekap dan daftar aktif, tetapi catatan pemakaiannya tetap
                  tersimpan. Pulihkan bila kontraknya masih berjalan.
                </p>
                <div className="mt-3">
                  {data.arsip.map((k) => (
                    <div
                      key={k.id}
                      className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-lineSoft px-4 py-3 sm:px-5"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[13.5px] font-semibold text-ink">{k.mediaNama}</p>
                        <p className="mt-0.5 truncate font-mono text-[11px] text-faint">
                          {k.temaNama} · {k.nomor || 'tanpa nomor'} · {k.items.length} item
                        </p>
                      </div>
                      <p className="font-mono text-[11.5px] tabular-nums text-muted">
                        {angka(k.terpakai)}/{angka(k.kuota)} terpakai
                      </p>
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={arsipBusy === k.id}
                        onClick={() => pulihkan(k.id, k.mediaNama)}
                      >
                        {arsipBusy === k.id ? 'Memulihkan' : 'Pulihkan'}
                      </Button>
                    </div>
                  ))}
                </div>
              </section>
            )}
            </div>
          </div>
        </div>
      )}

      {tambah && (
        <TambahKontrak
          onClose={() => setTambah(false)}
          onDone={() => {
            setTambah(false)
            load()
          }}
        />
      )}
    </>
  )
}