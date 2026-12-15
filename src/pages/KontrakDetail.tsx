import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { ApiError, api } from '../lib/api'
import { angka, labelSisaHari, labelTipe, rupiah, tanggalPanjang, tanggalPendek, waktuCatat } from '../lib/format'
import type { AuditKontrak, Kontrak, Master, RiwayatRow, SlotKontrak } from '../lib/types'
import { PageHead } from '../components/Shell'
import {
  Button, Dialog, EmptyState, ErrorState, Field, Input, LoadingRows, Select,
  SisaNumber, StatusMark, Textarea, useToast,
} from '../components/ui'

/* --------------------------------------------------------------- mutasi */

type Mode = 'pakai' | 'kembali' | 'kuota'
type KontrakLengkap = Kontrak & { temaNama: string }

const MODE_COPY: Record<Mode, { title: string; desc: string; cta: string; field: string }> = {
  pakai: {
    title: 'Catat pemakaian slot',
    desc: 'Slot yang dipakai mengurangi sisa. Isi judul konten yang tayang.',
    cta: 'Catat pemakaian',
    field: 'Judul konten',
  },
  kembali: {
    title: 'Kembalikan slot',
    desc: 'Dipakai saat konten batal tayang atau salah catat. Sisa bertambah kembali.',
    cta: 'Kembalikan slot',
    field: 'Catatan pengembalian',
  },
  kuota: {
    title: 'Ubah kuota item',
    desc: 'Dipakai saat adendum menambah atau mengurangi kuota. Alasan wajib diisi.',
    cta: 'Simpan kuota',
    field: 'Alasan perubahan',
  },
}

function MutasiDialog({
  itemId, itemLabel, sisa, mode, onClose, onDone,
}: {
  itemId: string
  itemLabel: string
  sisa: number
  mode: Mode
  onClose: () => void
  onDone: () => void
}) {
  const { push } = useToast()
  const copy = MODE_COPY[mode]
  const [jumlah, setJumlah] = useState('1')
  const [tanggal, setTanggal] = useState(new Date().toISOString().slice(0, 10))
  const [judul, setJudul] = useState('')
  const [link, setLink] = useState('')
  const [bukti, setBukti] = useState('')
  const [buktiNama, setBuktiNama] = useState('')
  const [unggahBusy, setUnggahBusy] = useState(false)
  const [alasan, setAlasan] = useState('')
  const [err, setErr] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  /* Uploading happens on pick, before the record is saved, so the form can show
     the real image and the server can verify the bytes. A record never points at
     a file that failed to arrive. */
  async function pilihGambar(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setErr(null)
    if (file.size > 5 * 1024 * 1024) {
      return setErr('Ukuran gambar melebihi 5 MB. Perkecil dulu, lalu unggah lagi.')
    }
    setUnggahBusy(true)
    try {
      const hasil = await api.unggahBukti(file)
      setBukti(hasil.nama)
      setBuktiNama(file.name)
    } catch (e2) {
      setErr(e2 instanceof ApiError ? e2.message : 'Gambar gagal diunggah.')
    } finally {
      setUnggahBusy(false)
    }
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (busy) return
    setErr(null)
    const n = Number(jumlah)
    if (!Number.isFinite(n) || n === 0) return setErr('Jumlah harus angka dan tidak nol.')
    if (mode !== 'kuota' && n < 0) return setErr('Jumlah harus lebih dari nol.')
    if (mode === 'pakai' && !judul.trim()) return setErr('Judul konten wajib diisi.')
    if (mode === 'kuota' && !alasan.trim()) return setErr('Alasan perubahan kuota wajib diisi.')

    setBusy(true)
    try {
      await api.addMutasi({
        itemSlotId: itemId,
        tipe: mode,
        jumlah: n,
        tanggal,
        judul: judul.trim() || undefined,
        link: link.trim() || undefined,
        bukti: bukti || undefined,
        alasan: alasan.trim() || undefined,
      })
      push('ok', mode === 'pakai' ? `${n} slot tercatat terpakai.` : mode === 'kembali' ? `${n} slot dikembalikan.` : 'Kuota item diperbarui.')
      onDone()
    } catch (e2) {
      setErr(e2 instanceof ApiError ? e2.message : 'Perubahan gagal disimpan.')
      setBusy(false)
    }
  }

  return (
    <Dialog
      open
      onClose={onClose}
      title={copy.title}
      description={copy.desc}
      width="sm"
      footer={
        <>
          <Button variant="quiet" onClick={onClose}>Batal</Button>
          <Button variant="primary" type="submit" form="mutasi-form" disabled={busy}>
            {busy ? 'Menyimpan' : copy.cta}
          </Button>
        </>
      }
    >
      <p className="mb-4 border-y border-lineSoft py-2 text-[12px] leading-relaxed text-muted">
        <span className="text-ink">{itemLabel}</span>
        <span className="mx-1.5 text-faint">·</span>
        sisa sekarang <span className="tnum font-mono text-ink">{sisa}</span>
      </p>

      <form id="mutasi-form" onSubmit={submit} className="space-y-3" noValidate>
        <div className="grid grid-cols-2 gap-3">
          <Field label={mode === 'kuota' ? 'Selisih kuota' : 'Jumlah slot'} htmlFor="m-jumlah"
            hint={mode === 'kuota' ? 'Angka negatif untuk mengurangi.' : undefined}>
            <Input
              id="m-jumlah"
              inputMode="numeric"
              value={jumlah}
              onChange={(e) => setJumlah(e.target.value.replace(/[^\d-]/g, ''))}
              autoFocus
              required
            />
          </Field>
          <Field label="Tanggal" htmlFor="m-tanggal">
            <Input id="m-tanggal" type="date" value={tanggal} onChange={(e) => setTanggal(e.target.value)} />
          </Field>
        </div>

        {mode === 'pakai' && (
          <>
            <Field label="Judul konten" htmlFor="m-judul">
              <Input id="m-judul" value={judul} onChange={(e) => setJudul(e.target.value)} placeholder="cth. Carousel bansos tahap dua" />
            </Field>
            <Field label="Link bukti tayang" htmlFor="m-link" hint="Boleh dikosongkan.">
              <Input id="m-link" type="url" value={link} onChange={(e) => setLink(e.target.value)} placeholder="https://" />
            </Field>

            <div>
              <p className="mb-1 text-[12px] font-semibold text-ink">Gambar bukti tayang</p>
              <p className="mb-2 text-[11.5px] leading-relaxed text-faint">
                Tangkapan layar lebih tahan lama daripada tautan. Unggah PNG, JPG, atau WebP, maksimal 5 MB.
              </p>

              {bukti ? (
                <div className="flex items-start gap-3 rounded border border-line bg-surfaceInset p-2">
                  <img
                    src={api.buktiUrl(bukti)}
                    alt={`Pratinjau bukti tayang ${buktiNama || 'yang diunggah'}`}
                    width={88}
                    height={88}
                    className="h-[88px] w-[88px] rounded border border-lineSoft object-cover"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[12px] text-ink">{buktiNama || 'Gambar terunggah'}</p>
                    <p className="mt-0.5 text-[11px] text-faint">Tersimpan dan siap dilampirkan.</p>
                    <Button
                      variant="quiet"
                      size="sm"
                      className="mt-1 -ml-2"
                      onClick={() => { setBukti(''); setBuktiNama('') }}
                    >
                      Ganti gambar
                    </Button>
                  </div>
                </div>
              ) : (
                <label
                  htmlFor="m-bukti"
                  className="flex min-h-11 cursor-pointer items-center justify-center rounded border border-dashed border-lineStrong bg-surfaceInset px-3 py-3 text-[12px] text-muted transition-colors hover:border-accentStrong hover:text-ink"
                >
                  {unggahBusy ? 'Mengunggah gambar' : 'Pilih gambar bukti'}
                </label>
              )}
              <input
                id="m-bukti"
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={pilihGambar}
                disabled={unggahBusy}
                className="sr-only"
              />
            </div>
          </>
        )}

        {mode !== 'pakai' && (
          <Field label={copy.field} htmlFor="m-alasan">
            <Textarea id="m-alasan" rows={3} value={alasan} onChange={(e) => setAlasan(e.target.value)} required />
          </Field>
        )}

        {err && (
          <p role="alert" className="border border-bad/30 bg-badSoft px-3 py-2 text-[12.5px] leading-relaxed text-bad">
            {err}
          </p>
        )}
      </form>
    </Dialog>
  )
}

/* --------------------------------------------------------------- riwayat */

function BuktiThumb({ nama, judul }: { nama: string; judul: string }) {
  const [buka, setBuka] = useState(false)
  const [gagal, setGagal] = useState(false)

  /* A restored backup can name an image deleted after it was taken. Saying so is
     better than a broken icon the admin cannot interpret. */
  if (gagal) {
    return (
      <p className="mt-1.5 inline-flex items-center gap-1.5 rounded border border-line bg-surfaceInset px-2 py-1 text-[11px] text-faint">
        Gambar bukti tidak tersedia
      </p>
    )
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setBuka(true)}
        aria-label={`Perbesar gambar bukti tayang ${judul}`}
        className="mt-1.5 block overflow-hidden rounded border border-lineSoft transition-colors hover:border-accentStrong"
      >
        <img
          src={api.buktiUrl(nama)}
          alt={`Bukti tayang ${judul}`}
          width={96}
          height={96}
          loading="lazy"
          onError={() => setGagal(true)}
          className="h-24 w-24 object-cover"
        />
      </button>
      {buka && (
        <Dialog open onClose={() => setBuka(false)} title="Bukti tayang" description={judul}>
          <img
            src={api.buktiUrl(nama)}
            alt={`Bukti tayang ${judul}`}
            onError={() => { setBuka(false); setGagal(true) }}
            className="mx-auto max-h-[70vh] w-auto rounded border border-line"
          />
        </Dialog>
      )}
    </>
  )
}

function LengkapiBuktiDialog({ row, onClose, onDone }: {
  row: SlotKontrak
  onClose: () => void
  onDone: () => void
}) {
  const [link, setLink] = useState(row.link ?? '')
  const [bukti, setBukti] = useState(row.bukti ?? '')
  const [nama, setNama] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [uploading, setUploading] = useState(false)
  const { push } = useToast()

  async function pilihGambar(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    if (file.size > 5 * 1024 * 1024) return setError('Ukuran gambar melebihi 5 MB.')
    setUploading(true)
    setError(null)
    try {
      const result = await api.unggahBukti(file)
      setBukti(result.nama)
      setNama(file.name)
    } catch (e2) {
      setError(e2 instanceof ApiError ? e2.message : 'Gambar gagal diunggah.')
    } finally {
      setUploading(false)
    }
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (busy) return
    setError(null)
    if (!link.trim() && !bukti) return setError('Tambahkan tautan atau gambar bukti tayang.')
    setBusy(true)
    try {
      await api.lengkapiBukti(row.id, { link: link.trim() || undefined, bukti: bukti || undefined })
      push('ok', 'Bukti tayang dilengkapi.')
      onDone()
    } catch (e2) {
      setError(e2 instanceof ApiError ? e2.message : 'Bukti gagal disimpan.')
      setBusy(false)
    }
  }

  return (
    <Dialog open onClose={onClose} title="Lengkapi bukti tayang" description={`${row.itemDeskripsi} · ${row.judul}`} width="sm"
      footer={<><Button variant="quiet" onClick={onClose}>Batal</Button><Button variant="primary" type="submit" form="bukti-lengkap-form" disabled={busy || uploading}>{busy ? 'Menyimpan' : 'Simpan bukti'}</Button></>}>
      <form id="bukti-lengkap-form" onSubmit={submit} className="space-y-3" noValidate>
        <Field label="Link bukti tayang" htmlFor="lengkap-link" hint="Opsional bila gambar dilampirkan.">
          <Input id="lengkap-link" type="url" value={link} onChange={(e) => setLink(e.target.value)} placeholder="https://" />
        </Field>
        <div>
          <p className="mb-1 text-[12px] font-semibold text-ink">Gambar bukti tayang</p>
          {bukti ? (
            <div className="flex items-center gap-3 rounded border border-line bg-surfaceInset p-2">
              <img src={api.buktiUrl(bukti)} alt="Pratinjau bukti tayang" width={64} height={64} className="h-16 w-16 rounded object-cover" />
              <span className="min-w-0 truncate text-[12px] text-ink">{nama || 'Gambar terlampir'}</span>
            </div>
          ) : (
            <label htmlFor="lengkap-bukti" className="flex min-h-11 cursor-pointer items-center justify-center rounded border border-dashed border-lineStrong px-3 py-3 text-[12px] text-muted hover:border-accentStrong hover:text-ink">
              {uploading ? 'Mengunggah gambar' : 'Pilih gambar · PNG, JPG, WebP · maks. 5 MB'}
            </label>
          )}
          <input id="lengkap-bukti" type="file" accept="image/png,image/jpeg,image/webp" onChange={pilihGambar} disabled={uploading} className="sr-only" />
        </div>
        {error && <p role="alert" className="border border-bad/30 bg-badSoft px-3 py-2 text-[12.5px] text-bad">{error}</p>}
      </form>
    </Dialog>
  )
}

function RiwayatDialog({ itemId, onClose, onChanged }: { itemId: string; onClose: () => void; onChanged: () => void }) {
  const { push } = useToast()
  const [rows, setRows] = useState<RiwayatRow[] | null>(null)
  const [err, setErr] = useState<string | null>(null)
  const [busyId, setBusyId] = useState<string | null>(null)

  const load = useCallback(() => {
    setErr(null)
    api
      .riwayat(itemId)
      .then((r) => setRows(r.riwayat))
      .catch((e) => setErr(e instanceof ApiError ? e.message : 'Riwayat gagal dimuat.'))
  }, [itemId])

  useEffect(load, [load])

  async function undo(id: string) {
    setBusyId(id)
    try {
      await api.deleteMutasi(id)
      push('ok', 'Catatan dibatalkan, sisa slot kembali seperti sebelumnya.')
      load()
      /* The contract trail lists the same usage rows, so it has to refresh too:
         otherwise a cancelled record would still read as active above. */
      onChanged()
    } catch (e) {
      push('bad', e instanceof ApiError ? e.message : 'Catatan gagal dibatalkan.')
    } finally {
      setBusyId(null)
    }
  }

  return (
    <Dialog open onClose={onClose} title="Riwayat perubahan" description="Urut dari yang terbaru. Setiap catatan bisa dibatalkan satu per satu." width="md">
      {err && <ErrorState message={err} onRetry={load} />}

      {!err && rows === null && <LoadingRows rows={4} />}

      {!err && rows && rows.length === 0 && (
        <EmptyState
          title="Belum ada catatan"
          body="Item ini belum pernah dipakai, dikembalikan, atau diubah kuotanya. Catatan akan muncul setelah ada pemakaian pertama."
        />
      )}

      {!err && rows && rows.length > 0 && (
        <ul className="divide-y divide-lineSoft">
          {rows.map((r) => (
            <li key={r.id} className="flex items-start gap-3 py-2.5">
              <div className="min-w-0 flex-1">
                <p className="text-[12.5px] leading-snug text-ink">
                  <span className="font-medium">{r.tipe === 'pakai' ? 'Pakai' : r.tipe === 'kembali' ? 'Kembali' : 'Kuota'}</span>{' '}
                  <span className="tnum font-mono">{r.jumlah > 0 ? `+${r.jumlah}` : r.jumlah}</span>
                  {r.judul && <span className="text-muted"> · {r.judul}</span>}
                </p>
                {r.alasan && <p className="mt-0.5 text-[11.5px] leading-snug text-muted">{r.alasan}</p>}
                {r.link && (
                  <a
                    href={r.link}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-1 inline-flex min-h-11 items-center gap-1.5 text-[11.5px] font-medium text-accentStrong underline decoration-1 underline-offset-2 hover:text-accentDeep"
                  >
                    Bukti tayang
                    <span className="font-mono text-[10.5px] font-normal text-faint">{hostOf(r.link)}</span>
                    <span className="sr-only">, terbuka di tab baru</span>
                  </a>
                )}
                {r.bukti && <BuktiThumb nama={r.bukti} judul={r.judul || 'catatan pemakaian'} />}
                <p className="mt-0.5 font-mono text-[10.5px] text-faint">
                  {waktuCatat(r.pada)} · {r.oleh}
                </p>
              </div>
              {/* Each row repeats the label "Batalkan", so the accessible name
                  carries the row context that sighted users get from position. */}
              <Button
                variant="quiet"
                size="sm"
                disabled={busyId === r.id}
                aria-label={`Batalkan catatan ${labelTipe(r.tipe).toLowerCase()} ${r.jumlah > 0 ? `tambah ${r.jumlah}` : `kurang ${Math.abs(r.jumlah)}`} tanggal ${tanggalPendek(r.tanggal)}`}
                onClick={() => undo(r.id)}
              >
                {busyId === r.id ? 'Membatalkan' : 'Batalkan'}
              </Button>
            </li>
          ))}
        </ul>
      )}
    </Dialog>
  )
}

/* ---------------------------------------------------------- item tambahan */

function TambahItem({ kontrakId, master, onClose, onDone }: {
  kontrakId: string
  master: Master | null
  onClose: () => void
  onDone: () => void
}) {
  const { push } = useToast()
  const [jenis, setJenis] = useState('')
  const [deskripsi, setDeskripsi] = useState('')
  const [kuota, setKuota] = useState('1')
  const [err, setErr] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (busy) return
    setErr(null)
    if (!deskripsi.trim()) return setErr('Deskripsi item wajib diisi.')
    if (!(Number(kuota) > 0)) return setErr('Kuota harus lebih dari nol.')
    setBusy(true)
    try {
      await api.addItem(kontrakId, {
        jenisSlotId: jenis || null,
        deskripsi: deskripsi.trim(),
        kuota: Number(kuota),
      })
      push('ok', 'Item slot ditambahkan.')
      onDone()
    } catch (e2) {
      setErr(e2 instanceof ApiError ? e2.message : 'Item gagal disimpan.')
      setBusy(false)
    }
  }

  return (
    <Dialog
      open
      onClose={onClose}
      title="Tambah item slot"
      description="Item slot adalah baris di rekap WhatsApp, misalnya 5 Reels RTP."
      width="sm"
      footer={
        <>
          <Button variant="quiet" onClick={onClose}>Batal</Button>
          <Button variant="primary" type="submit" form="item-form" disabled={busy}>
            {busy ? 'Menyimpan' : 'Tambah item'}
          </Button>
        </>
      }
    >
      <form id="item-form" onSubmit={submit} className="space-y-3" noValidate>
        <Field label="Jenis slot" htmlFor="i-jenis" hint="Boleh dikosongkan bila belum ada jenis yang cocok.">
          <Select id="i-jenis" value={jenis} onChange={(e) => setJenis(e.target.value)}>
            <option value="">Tanpa jenis</option>
            {master?.jenisSlot.map((j) => (
              <option key={j.id} value={j.id}>{j.nama}</option>
            ))}
          </Select>
        </Field>
        <Field label="Deskripsi" htmlFor="i-desk">
          <Input id="i-desk" value={deskripsi} onChange={(e) => setDeskripsi(e.target.value)} placeholder="cth. 15x Creative Content Video Tiktok" autoFocus required />
        </Field>
        <Field label="Kuota" htmlFor="i-kuota">
          <Input id="i-kuota" inputMode="numeric" value={kuota} onChange={(e) => setKuota(e.target.value.replace(/[^\d]/g, ''))} required />
        </Field>
        {err && (
          <p role="alert" className="border border-bad/30 bg-badSoft px-3 py-2 text-[12.5px] leading-relaxed text-bad">
            {err}
          </p>
        )}
              </form>
    </Dialog>
  )
}

/* ------------------------------------------------------------ edit kontrak */

function EditKontrak({ k, onClose, onDone }: { k: Kontrak; onClose: () => void; onDone: () => void }) {
  const { push } = useToast()
  const [nomor, setNomor] = useState(k.nomor ?? '')
  const [mulai, setMulai] = useState(k.tglMulai ?? '')
  const [akhir, setAkhir] = useState(k.tglBerakhir ?? '')
  const [catatan, setCatatan] = useState(k.catatan ?? '')
  const [nilai, setNilai] = useState(k.nilai == null ? '' : String(k.nilai))
  const [err, setErr] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (busy) return
    setErr(null)
    if (akhir && mulai && akhir < mulai) return setErr('Tanggal berakhir tidak boleh sebelum tanggal mulai.')
    setBusy(true)
    try {
      await api.updateKontrak(k.id, {
        nomor: nomor.trim(),
        tglMulai: mulai,
        tglBerakhir: akhir,
        nilai: nilai.trim() === '' ? null : Number(nilai),
        catatan: catatan.trim(),
      })
      push('ok', 'Data kontrak diperbarui.')
      onDone()
    } catch (e2) {
      setErr(e2 instanceof ApiError ? e2.message : 'Perubahan gagal disimpan.')
      setBusy(false)
    }
  }

  return (
    <Dialog
      open
      onClose={onClose}
      title="Ubah data kontrak"
      description="Nomor, tanggal, nilai, dan catatan. Kuota diubah pada masing-masing item."
      width="sm"
      footer={
        <>
          <Button variant="quiet" onClick={onClose}>Batal</Button>
          <Button variant="primary" type="submit" form="edit-form" disabled={busy}>
            {busy ? 'Menyimpan' : 'Simpan'}
          </Button>
        </>
      }
    >
      <form id="edit-form" onSubmit={submit} className="space-y-3" noValidate>
        <Field label="Nomor kontrak" htmlFor="e-nomor">
          <Input id="e-nomor" value={nomor} onChange={(e) => setNomor(e.target.value)} autoFocus />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Tanggal mulai" htmlFor="e-mulai">
            <Input id="e-mulai" type="date" value={mulai} onChange={(e) => setMulai(e.target.value)} />
          </Field>
          <Field label="Tanggal berakhir" htmlFor="e-akhir">
            <Input id="e-akhir" type="date" value={akhir} onChange={(e) => setAkhir(e.target.value)} />
          </Field>
        </div>
        <Field label="Nilai kontrak" htmlFor="e-nilai" hint="Opsional. Angka rupiah tanpa titik, misalnya 150000000.">
          <Input
            id="e-nilai"
            inputMode="numeric"
            value={nilai}
            onChange={(e) => setNilai(e.target.value.replace(/[^\d]/g, ''))}
          />
        </Field>
        <Field label="Catatan" htmlFor="e-catatan">
          <Textarea id="e-catatan" rows={2} value={catatan} onChange={(e) => setCatatan(e.target.value)} />
        </Field>
        {err && (
          <p role="alert" className="border border-bad/30 bg-badSoft px-3 py-2 text-[12.5px] leading-relaxed text-bad">
            {err}
          </p>
        )}
              </form>
    </Dialog>
  )
}

/* ---------------------------------------------------------- audit panel */

const AKSI_LABEL: Record<AuditKontrak['aksi'], string> = {
  dibuat: 'Kontrak dibuat',
  diubah: 'Kontrak diubah',
  diarsipkan: 'Kontrak diarsipkan',
  dipulihkan: 'Kontrak dipulihkan',
  'item-ditambah': 'Item ditambahkan',
  'item-dihapus': 'Item dihapus',
  dihapus: 'Kontrak dihapus',
}

const FIELD_TEXT: Record<string, string> = {
  nomor: 'Nomor kontrak',
  tglMulai: 'Tanggal mulai',
  tglBerakhir: 'Tanggal berakhir',
  nilai: 'Nilai kontrak',
  catatan: 'Catatan',
  diarsipkan: 'Status arsip',
  item: 'Item slot',
}

const KOSONG = '(kosong)'

/* The server only stores http(s) links, but a host label still needs a guard:
   a parse failure should hide the URL text, not crash the panel. */
function hostOf(url: string): string {
  try {
    return new URL(url).host
  } catch {
    return ''
  }
}

/* Raw values arrive from the server; money and dates are formatted here so the
   trail reads the same as the rest of the page. */
function tampilNilai(field: string, v: AuditKontrak['perubahan'][number]['dari']): string {
  if (v === null || v === undefined || v === '') return KOSONG
  if (field === 'nilai') return typeof v === 'number' ? rupiah(v) : String(v)
  if (field === 'tglMulai' || field === 'tglBerakhir') return tanggalPanjang(String(v))
  if (field === 'diarsipkan') return v ? 'Diarsipkan' : 'Aktif'
  return String(v)
}

type Feed = { kind: 'audit'; row: AuditKontrak } | { kind: 'slot'; row: SlotKontrak }

/* Contract edits and slot usage live in two collections with different shapes.
   Merging them by timestamp gives one honest timeline of the contract, which is
   what an admin actually needs when checking who recorded what.
   Slot rows carry the evidence link; without this join it would be stored and
   never shown anywhere in the register. */
function gabung(log: AuditKontrak[], slot: SlotKontrak[]): Feed[] {
  const feed: Feed[] = [
    ...log.map((row) => ({ kind: 'audit' as const, row })),
    ...slot.map((row) => ({ kind: 'slot' as const, row })),
  ]
  return feed.sort((a, b) => (a.row.pada === b.row.pada ? 0 : a.row.pada < b.row.pada ? 1 : -1))
}

function RiwayatKontrak({ kontrakId, refreshKey }: { kontrakId: string; refreshKey: number }) {
  const [feed, setFeed] = useState<Feed[] | null>(null)
  const [err, setErr] = useState<string | null>(null)
  const [lengkapi, setLengkapi] = useState<SlotKontrak | null>(null)

  const load = useCallback(() => {
    setErr(null)
    api
      .kontrakLog(kontrakId)
      .then((r) => setFeed(gabung(r.log, r.slot)))
      .catch((e) => setErr(e instanceof ApiError ? e.message : 'Riwayat kontrak gagal dimuat.'))
  }, [kontrakId])

  useEffect(() => {
    load()
  }, [load, refreshKey])

  const jumlahSlot = feed?.filter((f) => f.kind === 'slot').length ?? 0

  return (
    <div className="mt-3 overflow-hidden rounded-card border border-line bg-surface shadow-soft">
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1 border-b border-lineSoft px-4 py-3.5 sm:px-5">
        <h2 className="text-[14px] font-bold tracking-[-0.015em] text-ink">Riwayat kontrak</h2>
        {feed && (
          <p className="font-mono text-2xs uppercase tracking-[0.12em] text-faint">
            {feed.length} catatan{jumlahSlot > 0 ? ` · ${jumlahSlot} pemakaian slot` : ''}
          </p>
        )}
        <p className="basis-full text-[11.5px] text-faint sm:basis-auto sm:ml-auto">
          Perubahan kontrak dan setiap pemakaian slot, termasuk link bukti tayang. Urut dari yang terbaru.
        </p>
      </div>

      {err && (
        <div className="p-4 sm:p-5">
          <ErrorState message={err} onRetry={load} />
        </div>
      )}

      {!err && feed === null && (
        <div className="p-4 sm:p-5">
          <LoadingRows rows={2} />
        </div>
      )}

      {!err && feed !== null && feed.length === 0 && (
        <div className="p-4 sm:p-5">
          <EmptyState
            title="Belum ada catatan pada kontrak ini"
            body="Catatan muncul setelah ada pemakaian slot, perubahan data kontrak, atau item baru. Pakai tombol -1 pada item untuk mencatat pemakaian pertama."
          />
        </div>
      )}

      {!err && feed !== null && feed.length > 0 && (
        <ul className="divide-y divide-lineSoft">
          {feed.map((f) =>
            f.kind === 'audit' ? (
              <li key={f.row.id} className="px-4 py-3 sm:px-5">
                <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
                  <p className="text-[12.5px] font-semibold text-ink">
                    {AKSI_LABEL[f.row.aksi] ?? f.row.aksi}
                  </p>
                  <p className="font-mono text-[10.5px] text-faint">
                    {f.row.oleh} · {waktuCatat(f.row.pada)}
                  </p>
                </div>
                {f.row.perubahan.length > 0 && (
                  <ul className="mt-1.5 space-y-1">
                    {f.row.perubahan.map((p, i) => (
                      <li key={i} className="text-[11.5px] leading-relaxed text-muted">
                        <span className="font-medium text-ink">{FIELD_TEXT[p.field] ?? p.field}</span>
                        {': '}
                        <span className="text-faint">{tampilNilai(p.field, p.dari)}</span>
                        <span aria-hidden="true" className="px-1 text-faint">ke</span>
                        <span className="sr-only">menjadi</span>
                        <span className="font-medium text-ink">{tampilNilai(p.field, p.ke)}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            ) : (
              <li key={f.row.id} className="px-4 py-3 sm:px-5">
                <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
                  <p className="text-[12.5px] font-semibold text-ink">
                    {f.row.tipe === 'pakai' ? 'Slot dipakai' : f.row.tipe === 'kembali' ? 'Slot dikembalikan' : 'Kuota diubah'}
                  </p>
                  <span className="tnum font-mono text-[11.5px] text-muted">
                    {f.row.jumlah > 0 ? `+${f.row.jumlah}` : f.row.jumlah}
                  </span>
                  <p className="font-mono text-[10.5px] text-faint">
                    {f.row.oleh} · {waktuCatat(f.row.pada)}
                  </p>
                </div>
                <p className="mt-0.5 text-[11.5px] leading-snug text-muted">
                  {f.row.itemDeskripsi}
                  {f.row.judul ? ` · ${f.row.judul}` : ''}
                </p>
                {f.row.alasan && (
                  <p className="mt-0.5 text-[11.5px] leading-snug text-muted">{f.row.alasan}</p>
                )}
                {f.row.link && (
                  <a
                    href={f.row.link}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-0.5 inline-flex min-h-11 items-center gap-1.5 text-[11.5px] font-medium text-accentStrong underline decoration-1 underline-offset-2 hover:text-accentDeep"
                  >
                    Bukti tayang
                    <span className="font-mono text-[10.5px] font-normal text-faint">{hostOf(f.row.link)}</span>
                    <span className="sr-only">, terbuka di tab baru</span>
                  </a>
                )}
                {f.kind === 'slot' && f.row.bukti && (
                  <BuktiThumb
                    nama={f.row.bukti}
                    judul={f.row.judul || f.row.itemDeskripsi || 'catatan pemakaian'}
                  />
                )}
                {f.kind === 'slot' && f.row.tipe === 'pakai' && (
                  <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1">
                    {f.row.link || f.row.bukti ? (
                      <span className="text-[11px] font-semibold text-mint">Bukti lengkap</span>
                    ) : (
                      <>
                        <span className="text-[11px] font-semibold text-warn">Menunggu bukti</span>
                        <Button variant="outline" size="sm" onClick={() => setLengkapi(f.row)}>Lengkapi bukti</Button>
                      </>
                    )}
                    {f.row.buktiDilengkapiOleh && f.row.buktiDilengkapiPada && (
                      <span className="text-[10.5px] text-faint">
                        Bukti dilengkapi oleh {f.row.buktiDilengkapiOleh} · {waktuCatat(f.row.buktiDilengkapiPada)}
                      </span>
                    )}
                  </div>
                )}
              </li>
            ),
          )}
        </ul>
      )}
      {lengkapi && (
        <LengkapiBuktiDialog
          row={lengkapi}
          onClose={() => setLengkapi(null)}
          onDone={() => {
            setLengkapi(null)
            load()
          }}
        />
      )}
    </div>
  )
}

/* ------------------------------------------------------------------ page */

export default function KontrakDetailPage() {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const { push } = useToast()

  const [data, setData] = useState<KontrakLengkap | null>(null)
  const [master, setMaster] = useState<Master | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

  const [mutasi, setMutasi] = useState<{ itemId: string; label: string; sisa: number; mode: Mode } | null>(null)
  const [riwayat, setRiwayat] = useState<string | null>(null)
  const [tambahItem, setTambahItem] = useState(false)
  const [edit, setEdit] = useState(false)
  const [hapus, setHapus] = useState(false)
  const [hapusBusy, setHapusBusy] = useState(false)
  const [hapusErr, setHapusErr] = useState<string | null>(null)
  const [arsipBusy, setArsipBusy] = useState(false)
  const [hapusItem, setHapusItem] = useState<{ id: string; label: string } | null>(null)
  const [hapusItemBusy, setHapusItemBusy] = useState(false)
  const [hapusItemErr, setHapusItemErr] = useState<string | null>(null)
  /* Bumped after every successful write so the contract trail refetches. */
  const [logKey, setLogKey] = useState(0)

  const load = useCallback(() => {
    setLoading(true)
    setError(null)
    Promise.all([api.overview(), api.master()])
      .then(([o, m]) => {
        const found =
          o.tema.flatMap((t) => t.kontrak.map((k) => ({ ...k, temaNama: t.nama }))).find((k) => k.id === id) ??
          o.arsip.find((k) => k.id === id)
        if (!found) {
          setError('Kontrak ini tidak ditemukan. Kemungkinan sudah dihapus atau tautannya berubah.')
          setData(null)
        } else {
          setData(found)
        }
        setMaster(m)
      })
      .catch((e) => setError(e instanceof ApiError ? e.message : 'Detail kontrak gagal dimuat.'))
      .finally(() => setLoading(false))
  }, [id])

  useEffect(load, [load])

  const totalItem = useMemo(() => data?.items.length ?? 0, [data])

  const [quickBusy, setQuickBusy] = useState<string | null>(null)

  /* +1 applies at once: a return needs no mandatory field and stays reversible in Riwayat.
     -1 opens the dialog instead, because the server requires the aired content title. */
  async function quickKembali(itemId: string, label: string) {
    if (quickBusy) return
    setQuickBusy(itemId)
    try {
      await api.addMutasi({
        itemSlotId: itemId,
        tipe: 'kembali',
        jumlah: 1,
        tanggal: new Date().toISOString().slice(0, 10),
      })
      push('ok', `1 slot dikembalikan pada ${label}.`)
      load()
    } catch (e) {
      push('bad', e instanceof ApiError ? e.message : 'Slot gagal dikembalikan.')
    } finally {
      setQuickBusy(null)
    }
  }

  /* The server refuses to delete a contract that already has usage history, so archiving
     must be reachable from this screen: the error message points the admin here. */
  async function arsipkan() {
    if (!data || arsipBusy) return
    setArsipBusy(true)
    const restoring = Boolean(data.diarsipkan)
    try {
      await api.updateKontrak(data.id, { diarsipkan: !restoring })
      push('ok', restoring ? 'Kontrak kembali ke daftar aktif.' : 'Kontrak diarsipkan. Catatan lama tetap utuh.')
      navigate('/kontrak', { replace: true })
    } catch (e) {
      push('bad', e instanceof ApiError ? e.message : 'Kontrak gagal diubah statusnya.')
      setArsipBusy(false)
    }
  }

  async function konfirmasiHapusItem() {
    if (!hapusItem || hapusItemBusy) return
    setHapusItemBusy(true)
    setHapusItemErr(null)
    try {
      await api.deleteItem(hapusItem.id)
      push('ok', 'Item slot dihapus dari kontrak.')
      setHapusItem(null)
      load()
      setLogKey((v) => v + 1)
    } catch (e) {
      setHapusItemErr(e instanceof ApiError ? e.message : 'Item gagal dihapus.')
    } finally {
      setHapusItemBusy(false)
    }
  }

  async function konfirmasiHapus() {
    if (!data) return
    setHapusBusy(true)
    setHapusErr(null)
    try {
      await api.deleteKontrak(data.id)
      push('ok', 'Kontrak dihapus.')
      navigate('/kontrak', { replace: true })
    } catch (e) {
      setHapusErr(e instanceof ApiError ? e.message : 'Kontrak gagal dihapus.')
      setHapusBusy(false)
    }
  }

  return (
    <>
      <PageHead
        kicker={
          loading ? 'Kontrak' : data ? data.temaNama : 'Kontrak'
        }
        title={loading ? 'Memuat kontrak' : data ? data.mediaNama : 'Kontrak tidak ditemukan'}
        intro={data ? (data.nomor ? `Nomor ${data.nomor}` : 'Tanpa nomor kontrak') : undefined}
        actions={
          <>
            <Button variant="quiet" onClick={() => navigate('/kontrak')}>
              Daftar kontrak
            </Button>
            {data && (
              <>
                <Button variant="outline" onClick={() => setEdit(true)}>Ubah kontrak</Button>
                <Button variant="primary" onClick={() => setTambahItem(true)}>Tambah item</Button>
              </>
            )}
          </>
        }
      />

      {loading && (
        <div className="mx-auto max-w-[1280px] px-4 py-6 sm:px-6">
          <div className="panel px-4 py-2 sm:px-5">
            <LoadingRows rows={5} />
          </div>
        </div>
      )}

      {!loading && error && (
        <div className="mx-auto max-w-[1280px] px-4 py-6 sm:px-6">
          <ErrorState message={error} onRetry={load} />
        </div>
      )}

      {!loading && !error && data && (
        <div className="mx-auto max-w-[1280px] px-4 py-5 sm:px-6">
          {data.diarsipkan && (
            <p className="mb-4 rounded-card border border-warnLine bg-warnSoft px-4 py-3 text-[12.5px] leading-relaxed text-warnText">
              Kontrak ini diarsipkan. Kontrak tidak muncul di daftar aktif maupun di rekap WhatsApp,
              tetapi seluruh catatan pemakaiannya masih tersimpan. Tekan Pulihkan kontrak untuk
              mengembalikannya.
            </p>
          )}

          <dl className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 sm:gap-3">
            <div className="rounded-card border border-line bg-surface px-4 py-3.5 shadow-soft">
              <dt className="text-[10.5px] font-semibold uppercase tracking-[0.1em] text-faint">Status</dt>
              <dd className="mt-2"><StatusMark status={data.status} /></dd>
            </div>
            <div className="rounded-card border border-line bg-surface px-4 py-3.5 shadow-soft">
              <dt className="text-[10.5px] font-semibold uppercase tracking-[0.1em] text-faint">Berakhir</dt>
              <dd className="mt-2 text-[13px] font-medium text-ink">
                {data.tglBerakhir ? tanggalPanjang(data.tglBerakhir) : 'tanpa tanggal'}
                {data.sisaHari !== null && (
                  <span className="mt-0.5 block whitespace-nowrap font-mono text-[11.5px] font-normal text-muted sm:mt-0 sm:ml-2 sm:inline">
                    ({labelSisaHari(data.sisaHari)})
                  </span>
                )}
              </dd>
            </div>
            <div className="rounded-card border border-line bg-surface px-4 py-3.5 shadow-soft">
              <dt className="text-[10.5px] font-semibold uppercase tracking-[0.1em] text-faint">Kuota</dt>
              <dd className="mt-2 tnum font-mono text-[15px] font-semibold text-ink">
                {angka(data.terpakai)}/{angka(data.kuota)}
              </dd>
            </div>
            {/* Sisa is the figure the whole screen exists for, so it is the one
                card with the accent tint. */}
            <div className="rounded-card border border-accentLine bg-accentSoft px-4 py-3.5 shadow-soft">
              <dt className="text-[10.5px] font-semibold uppercase tracking-[0.1em] text-accentDeep/80">Sisa</dt>
              <dd className="mt-2 text-[19px] leading-none"><SisaNumber sisa={data.sisa} /></dd>
            </div>
          </dl>

          {(data.mediaPic || data.mediaTelepon || data.nilai !== null || data.catatan) && (
            <div className="mt-3 rounded-card border border-line bg-surface px-4 py-3.5 text-[12.5px] leading-relaxed text-muted shadow-soft">
              <p>
                {data.mediaPic && <>PIC <span className="font-medium text-ink">{data.mediaPic}</span></>}
                {data.mediaPic && data.mediaTelepon && <span className="mx-1.5 text-faint">·</span>}
                {data.mediaTelepon && <span className="font-mono text-ink">{data.mediaTelepon}</span>}
                {data.nilai !== null && (
                  <>
                    <span className="mx-1.5 text-faint">·</span>
                    Nilai <span className="font-medium text-ink">{rupiah(data.nilai)}</span>
                  </>
                )}
              </p>
              {data.catatan && <p className="mt-1.5 max-w-[70ch]">{data.catatan}</p>}
            </div>
          )}

          <div className="mt-3 overflow-hidden rounded-card border border-line bg-surface shadow-soft">
            <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1 border-b border-lineSoft px-4 py-3.5 sm:px-5">
              <h2 className="text-[14px] font-bold tracking-[-0.015em] text-ink">Item slot</h2>
              <p className="font-mono text-2xs uppercase tracking-[0.12em] text-faint">
                {totalItem} item
              </p>
              <p className="basis-full text-[11.5px] text-faint sm:basis-auto sm:ml-auto">
                Tombol &minus;1 mencatat satu slot terpakai, +1 menariknya kembali.
              </p>
            </div>

            {totalItem === 0 && (
              <div className="p-4 sm:p-5">
                <EmptyState
                  title="Kontrak ini belum punya item slot"
                  body="Tambahkan item seperti jumlah Reels atau artikel, lengkap dengan kuotanya. Tanpa item, tidak ada sisa yang bisa dicatat."
                  action={<Button variant="primary" onClick={() => setTambahItem(true)}>Tambah item</Button>}
                />
              </div>
            )}

            {totalItem > 0 && (
              <div>
                {data.items.map((it) => (
                  <div
                    key={it.id}
                    className="grid grid-cols-[1fr_auto] items-start gap-x-4 gap-y-2 border-b border-lineSoft px-4 py-3 transition-colors last:border-0 hover:bg-surfaceSoft sm:grid-cols-[minmax(0,1fr)_6rem_auto] sm:items-center sm:px-5"
                  >
                    <div className="min-w-0">
                      <p className="text-[13.5px] font-medium leading-snug text-ink">{it.deskripsi}</p>
                      <p className="mt-0.5 font-mono text-[11px] text-faint">
                        terpakai {it.terpakai} · kuota {it.kuota}
                      </p>
                    </div>

                    <div className="hidden sm:block">
                      <p className="font-mono text-2xs uppercase tracking-[0.1em] text-faint">sisa</p>
                      <p className="mt-0.5 text-[16px] leading-none"><SisaNumber sisa={it.sisa} /></p>
                    </div>

                    <div className="text-right sm:hidden">
                      <p className="text-[16px] leading-none"><SisaNumber sisa={it.sisa} /></p>
                      <p className="mt-0.5 font-mono text-[10px] uppercase tracking-[0.1em] text-faint">sisa</p>
                    </div>

                    <div className="col-span-2 flex flex-wrap items-center justify-end gap-1.5 sm:col-span-1">
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={it.sisa <= 0}
                        aria-label={`Pakai satu slot ${it.deskripsi}`}
                        title="Catat satu slot terpakai"
                        onClick={() => setMutasi({ itemId: it.id, label: it.deskripsi, sisa: it.sisa, mode: 'pakai' })}
                      >
                        <span aria-hidden="true">&minus;1</span>
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        aria-label={`Kembalikan satu slot ${it.deskripsi}`}
                        title={it.terpakai < 1 ? 'Belum ada slot terpakai untuk dikembalikan' : 'Kembalikan satu slot'}
                        disabled={quickBusy === it.id || it.terpakai < 1}
                        onClick={() => quickKembali(it.id, it.deskripsi)}
                      >
                        <span aria-hidden="true">+1</span>
                      </Button>
                      <Button
                        variant="quiet"
                        size="sm"
                        onClick={() => setMutasi({ itemId: it.id, label: it.deskripsi, sisa: it.sisa, mode: 'kuota' })}
                      >
                        Ubah kuota
                      </Button>
                      <Button
                        variant="quiet"
                        size="sm"
                        onClick={() => setRiwayat(it.id)}
                      >
                        Riwayat
                      </Button>
                      <Button
                        variant="quiet"
                        size="sm"
                        aria-label={`Hapus item ${it.deskripsi}`}
                        title="Hapus item"
                        onClick={() => {
                          setHapusItemErr(null)
                          setHapusItem({ id: it.id, label: it.deskripsi })
                        }}
                      >
                        Hapus
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {data && <RiwayatKontrak kontrakId={data.id} refreshKey={logKey} />}

          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-card border border-line bg-surface px-4 py-3 shadow-soft">
            <p className="text-[12px] text-muted">
              Kontrak dengan riwayat pemakaian tidak bisa dihapus, hanya diarsipkan.
            </p>
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" size="sm" onClick={arsipkan} disabled={arsipBusy}>
                {arsipBusy
                  ? (data.diarsipkan ? 'Memulihkan' : 'Mengarsipkan')
                  : (data.diarsipkan ? 'Pulihkan kontrak' : 'Arsipkan kontrak')}
              </Button>
              <Button variant="danger" size="sm" onClick={() => setHapus(true)}>
                Hapus kontrak
              </Button>
            </div>
          </div>
        </div>
      )}

      {mutasi && (
        <MutasiDialog
          itemId={mutasi.itemId}
          itemLabel={mutasi.label}
          sisa={mutasi.sisa}
          mode={mutasi.mode}
          onClose={() => setMutasi(null)}
          onDone={() => {
            setMutasi(null)
            load()
            setLogKey((v) => v + 1)
          }}
        />
      )}

      {riwayat && (
        <RiwayatDialog
          itemId={riwayat}
          onClose={() => setRiwayat(null)}
          onChanged={() => {
            setLogKey((v) => v + 1)
            load()
          }}
        />
      )}

      {tambahItem && data && (
        <TambahItem
          kontrakId={data.id}
          master={master}
          onClose={() => setTambahItem(false)}
          onDone={() => {
            setTambahItem(false)
            load()
            setLogKey((v) => v + 1)
          }}
        />
      )}

      {edit && data && (
        <EditKontrak
          k={data}
          onClose={() => setEdit(false)}
          onDone={() => {
            setEdit(false)
            load()
            setLogKey((v) => v + 1)
          }}
        />
      )}

      {hapusItem && (
        <Dialog
          open
          onClose={() => setHapusItem(null)}
          title="Hapus item slot ini?"
          description={`${hapusItem.label}. Item yang belum pernah dipakai bisa dihapus permanen.`}
          width="sm"
          footer={
            <>
              <Button variant="quiet" onClick={() => setHapusItem(null)}>Batal</Button>
              <Button variant="danger" onClick={konfirmasiHapusItem} disabled={hapusItemBusy}>
                {hapusItemBusy ? 'Menghapus' : 'Hapus item'}
              </Button>
            </>
          }
        >
          <p className="text-[12.5px] leading-relaxed text-muted">
            Item yang sudah punya riwayat pemakaian akan ditolak oleh sistem. Kalau item itu salah
            dibuat tetapi sudah dipakai, kosongkan sisanya dengan Ubah kuota, jangan dihapus.
          </p>
          {hapusItemErr && (
            <p role="alert" className="mt-3 border border-bad/30 bg-badSoft px-3 py-2 text-[12.5px] leading-relaxed text-bad">
              {hapusItemErr}
            </p>
          )}
        </Dialog>
      )}

      {hapus && data && (
        <Dialog
          open
          onClose={() => setHapus(false)}
          title="Hapus kontrak ini?"
          description={`${data.mediaNama} · ${data.temaNama}. Tindakan ini tidak bisa dibatalkan.`}
          width="sm"
          footer={
            <>
              <Button variant="quiet" onClick={() => setHapus(false)}>Batal</Button>
              <Button variant="danger" onClick={konfirmasiHapus} disabled={hapusBusy}>
                {hapusBusy ? 'Menghapus' : 'Hapus permanen'}
              </Button>
            </>
          }
        >
          <p className="text-[12.5px] leading-relaxed text-muted">
            Kontrak yang sudah punya riwayat pemakaian akan ditolak oleh sistem. Untuk kontrak
            seperti itu, gunakan arsip agar catatan lama tetap utuh.
          </p>
          {hapusErr && (
            <p role="alert" className="mt-3 border border-bad/30 bg-badSoft px-3 py-2 text-[12.5px] leading-relaxed text-bad">
              {hapusErr}
            </p>
          )}
        </Dialog>
      )}
    </>
  )
}
