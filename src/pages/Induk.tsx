import { useCallback, useEffect, useState } from 'react'
import { ApiError, api } from '../lib/api'
import type { Cadangan, Master } from '../lib/types'
import { angka, waktuCatat } from '../lib/format'
import { PageHead } from '../components/Shell'
import {
  Button, Dialog, EmptyState, ErrorState, Field, Input, LoadingRows, Textarea, cx, useToast,
} from '../components/ui'

type Tab = 'tema' | 'media' | 'jenis' | 'cadangan' | 'kesiapan'

const TABS: { id: Tab; label: string; hint: string }[] = [
  { id: 'tema', label: 'Tema', hint: 'Kelompok kerja sama, urutannya menentukan urutan di rekap' },
  { id: 'media', label: 'Media', hint: 'Media partner beserta PIC' },
  { id: 'jenis', label: 'Jenis slot', hint: 'Artikel, Reels, Feed, dan sejenisnya' },
  { id: 'cadangan', label: 'Cadangan', hint: 'Salinan data yang bisa dipulihkan kalau ada kekeliruan' },
  { id: 'kesiapan', label: 'Kesiapan', hint: 'Pemeriksaan sebelum aplikasi dipakai rutin' },
]

const JENIS_LABEL: Record<Cadangan['jenis'], string> = {
  harian: 'Harian',
  manual: 'Manual',
  lain: 'Otomatis',
}

function TemaPanel({ m, reload }: { m: Master; reload: () => void }) {
  const { push } = useToast()
  const [nama, setNama] = useState('')
  const [err, setErr] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [editId, setEditId] = useState<string | null>(null)
  const [editNama, setEditNama] = useState('')
  const [editErr, setEditErr] = useState<string | null>(null)
  const [editBusy, setEditBusy] = useState(false)

  async function tambah(e: React.FormEvent) {
    e.preventDefault()
    if (busy || !nama.trim()) return
    setErr(null)
    setBusy(true)
    try {
      await api.createTema(nama.trim())
      setNama('')
      push('ok', 'Tema ditambahkan.')
      reload()
    } catch (e2) {
      setErr(e2 instanceof ApiError ? e2.message : 'Tema gagal disimpan.')
    } finally {
      setBusy(false)
    }
  }

  async function ubahUrutan(id: string, urutan: number) {
    try {
      await api.updateTema(id, { urutan })
      reload()
    } catch (e) {
      push('bad', e instanceof ApiError ? e.message : 'Urutan gagal disimpan.')
    }
  }


  function mulaiUbah(id: string, namaLama: string) {
    setEditId(id)
    setEditNama(namaLama)
    setEditErr(null)
  }

  async function simpanNama(e: React.FormEvent) {
    e.preventDefault()
    if (editBusy || !editId) return
    if (!editNama.trim()) return setEditErr('Nama tema wajib diisi.')
    setEditBusy(true)
    setEditErr(null)
    try {
      await api.updateTema(editId, { nama: editNama.trim() })
      push('ok', 'Nama tema diperbarui.')
      setEditId(null)
      reload()
    } catch (e) {
      setEditErr(e instanceof ApiError ? e.message : 'Nama tema gagal disimpan.')
    } finally {
      setEditBusy(false)
    }
  }

  async function ubahArsip(id: string, nama: string, diarsipkan: boolean) {
    try {
      await api.updateTema(id, { diarsipkan: !diarsipkan })
      push('ok', diarsipkan ? `Tema ${nama} dipulihkan.` : `Tema ${nama} diarsipkan.`)
      reload()
    } catch (e) {
      push('bad', e instanceof ApiError ? e.message : 'Status tema gagal diubah.')
    }
  }

  const urut = [...m.tema].sort((a, b) => a.urutan - b.urutan)

  return (
    <div className="space-y-3">
      <form
        onSubmit={tambah}
        className="flex flex-col gap-2 rounded-card border border-line bg-surface px-4 py-3.5 shadow-soft sm:flex-row sm:items-end"
      >
        <Field label="Tema baru" htmlFor="t-nama" className="flex-1">
          <Input id="t-nama" value={nama} onChange={(e) => setNama(e.target.value)} placeholder="cth. Anggaran RO Media Sosial 2027" />
        </Field>
        <Button variant="primary" type="submit" disabled={busy || !nama.trim()}>
          {busy ? 'Menyimpan' : 'Tambah tema'}
        </Button>
      </form>
      {err && (
        <p role="alert" className="rounded border border-badLine bg-badSoft px-3 py-2 text-[12.5px] text-bad">{err}</p>
      )}

      <div className="overflow-hidden rounded-card border border-line bg-surface shadow-soft">
        {urut.map((t) => (
          <div
            key={t.id}
            className="grid grid-cols-[2.5rem_1fr_auto] items-center gap-x-3 gap-y-2 border-b border-lineSoft px-4 py-2.5 transition-colors last:border-0 hover:bg-surfaceSoft sm:grid-cols-[2.5rem_1fr_auto_auto]"
          >
            <Input
              aria-label={`Urutan ${t.nama}`}
              inputMode="numeric"
              defaultValue={String(t.urutan)}
              onBlur={(e) => {
                const v = Number(e.target.value)
                if (Number.isFinite(v) && v !== t.urutan) ubahUrutan(t.id, v)
              }}
              className="tnum px-1 text-center font-mono"
            />
            <p className={cx('text-[13px] font-medium', t.diarsipkan ? 'text-muted' : 'text-ink')}>{t.nama}</p>
            <span className="font-mono text-2xs uppercase tracking-[0.1em] text-faint">
              {t.diarsipkan ? 'arsip' : 'aktif'}
            </span>
            <div className="col-span-3 flex flex-wrap justify-start gap-1.5 sm:col-span-1 sm:justify-end">
              <Button variant="quiet" size="sm" onClick={() => mulaiUbah(t.id, t.nama)}>
                Ubah nama
              </Button>
              <Button variant="quiet" size="sm" onClick={() => ubahArsip(t.id, t.nama, t.diarsipkan)}>
                {t.diarsipkan ? 'Pulihkan' : 'Arsipkan'}
              </Button>
            </div>
          </div>
        ))}
      </div>
      <p className="max-w-[74ch] text-[11.5px] leading-relaxed text-faint">
        Ubah angka urutan lalu pindahkan fokus dari kolom untuk menyimpan. Urutan ini dipakai
        pada blok tema di rekap WhatsApp. Tema yang diarsipkan tidak muncul di daftar kontrak maupun
        rekap, tetapi kontraknya tetap tersimpan.
      </p>

      <Dialog
        open={editId !== null}
        onClose={() => setEditId(null)}
        title="Ubah nama tema"
        description="Nama baru langsung dipakai pada daftar kontrak dan rekap WhatsApp."
        width="sm"
        footer={
          <>
            <Button variant="quiet" onClick={() => setEditId(null)}>Batal</Button>
            <Button variant="primary" type="submit" form="tema-form" disabled={editBusy}>
              {editBusy ? 'Menyimpan' : 'Simpan nama'}
            </Button>
          </>
        }
      >
        <form id="tema-form" onSubmit={simpanNama} className="space-y-3" noValidate>
          <Field label="Nama tema" htmlFor="te-nama">
            <Input id="te-nama" value={editNama} onChange={(e) => setEditNama(e.target.value)} autoFocus />
          </Field>
          {editErr && (
            <p role="alert" className="border border-bad/30 bg-badSoft px-3 py-2 text-[12.5px] text-bad">{editErr}</p>
          )}
        </form>
      </Dialog>
    </div>
  )
}

function MediaPanel({ m, reload }: { m: Master; reload: () => void }) {
  const { push } = useToast()
  const [open, setOpen] = useState(false)
  const [nama, setNama] = useState('')
  const [pic, setPic] = useState('')
  const [telepon, setTelepon] = useState('')
  const [catatan, setCatatan] = useState('')
  const [err, setErr] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [q, setQ] = useState('')
  const [editId, setEditId] = useState<string | null>(null)
  const [edit, setEdit] = useState({ nama: '', pic: '', telepon: '', catatan: '' })
  const [editErr, setEditErr] = useState<string | null>(null)
  const [editBusy, setEditBusy] = useState(false)

  function mulaiUbah(x: { id: string; nama: string; pic: string; telepon: string; catatan: string }) {
    setEditId(x.id)
    setEdit({ nama: x.nama, pic: x.pic, telepon: x.telepon, catatan: x.catatan })
    setEditErr(null)
  }

  async function simpanUbah(e: React.FormEvent) {
    e.preventDefault()
    if (editBusy || !editId) return
    if (!edit.nama.trim()) return setEditErr('Nama media wajib diisi.')
    setEditBusy(true)
    setEditErr(null)
    try {
      await api.updateMedia(editId, {
        nama: edit.nama.trim(),
        pic: edit.pic.trim(),
        telepon: edit.telepon.trim(),
        catatan: edit.catatan.trim(),
      })
      push('ok', 'Data media diperbarui.')
      setEditId(null)
      reload()
    } catch (e2) {
      setEditErr(
        e2 instanceof ApiError && e2.status === 409
          ? 'Nama media ini sudah dipakai media lain. Gunakan nama yang membedakan.'
          : e2 instanceof ApiError ? e2.message : 'Media gagal disimpan.'
      )
    } finally {
      setEditBusy(false)
    }
  }

  async function ubahArsip(x: { id: string; nama: string; diarsipkan: boolean }) {
    try {
      await api.updateMedia(x.id, { diarsipkan: !x.diarsipkan })
      push('ok', x.diarsipkan ? `Media ${x.nama} dipulihkan.` : `Media ${x.nama} diarsipkan.`)
      reload()
    } catch (e) {
      push('bad', e instanceof ApiError ? e.message : 'Status media gagal diubah.')
    }
  }

  const daftar = m.media
    .filter((x) => !q || `${x.nama} ${x.pic}`.toLowerCase().includes(q.toLowerCase()))
    .slice()
    .sort((a, b) => a.nama.localeCompare(b.nama))

  async function simpan(e: React.FormEvent) {
    e.preventDefault()
    if (busy) return
    setErr(null)
    if (!nama.trim()) return setErr('Nama media wajib diisi.')
    setBusy(true)
    try {
      await api.createMedia({ nama: nama.trim(), pic: pic.trim(), telepon: telepon.trim(), catatan: catatan.trim() })
      push('ok', 'Media ditambahkan.')
      setOpen(false)
      setNama(''); setPic(''); setTelepon(''); setCatatan('')
      reload()
    } catch (e2) {
      setErr(
        e2 instanceof ApiError && e2.status === 409
          ? 'Nama media ini sudah ada di daftar. Gunakan nama yang membedakan.'
          : e2 instanceof ApiError ? e2.message : 'Media gagal disimpan.'
      )
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-col gap-2 rounded-card border border-line bg-surface px-4 py-3.5 shadow-soft sm:flex-row sm:items-end">
        <Field label="Cari media" htmlFor="m-cari" className="flex-1">
          <Input id="m-cari" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Nama media atau PIC" />
        </Field>
        <Button variant="primary" onClick={() => setOpen(true)}>Tambah media</Button>
      </div>

      <div className="overflow-hidden rounded-card border border-line bg-surface shadow-soft">
        {daftar.length === 0 && (
          <div className="p-4 sm:p-5">
            <EmptyState
              title={q ? 'Tidak ada media yang cocok' : 'Belum ada media'}
              body={q ? 'Kata kunci tidak menemukan media. Coba nama lain.' : 'Tambahkan media partner lebih dulu, baru kontraknya bisa dibuat.'}
              action={!q ? <Button variant="primary" onClick={() => setOpen(true)}>Tambah media</Button> : undefined}
            />
          </div>
        )}

        {daftar.map((x) => (
          <div key={x.id} className="grid grid-cols-[1fr_auto] items-baseline gap-x-4 gap-y-1 border-b border-lineSoft px-4 py-2.5 transition-colors last:border-0 hover:bg-surfaceSoft sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto_auto]">
            <p className={cx('text-[13px] font-medium', x.diarsipkan ? 'text-muted' : 'text-ink')}>{x.nama}</p>
            <p className="col-span-2 text-[11.5px] text-muted sm:col-span-1">
              {x.pic || 'tanpa PIC'}
              {x.telepon && <span className="ml-1.5 font-mono text-faint">{x.telepon}</span>}
            </p>
            <span className="font-mono text-2xs uppercase tracking-[0.1em] text-faint">
              {x.diarsipkan ? 'arsip' : ''}
            </span>
            <div className="col-span-2 flex flex-wrap justify-end gap-1.5 sm:col-span-1">
              <Button variant="quiet" size="sm" onClick={() => mulaiUbah(x)}>Ubah</Button>
              <Button variant="quiet" size="sm" onClick={() => ubahArsip(x)}>
                {x.diarsipkan ? 'Pulihkan' : 'Arsipkan'}
              </Button>
            </div>
          </div>
        ))}
      </div>

      <Dialog
        open={editId !== null}
        onClose={() => setEditId(null)}
        title="Ubah data media"
        description="Nama, PIC, telepon, dan catatan dipakai pada semua kontrak media ini."
        width="sm"
        footer={
          <>
            <Button variant="quiet" onClick={() => setEditId(null)}>Batal</Button>
            <Button variant="primary" type="submit" form="media-edit-form" disabled={editBusy}>
              {editBusy ? 'Menyimpan' : 'Simpan perubahan'}
            </Button>
          </>
        }
      >
        <form id="media-edit-form" onSubmit={simpanUbah} className="space-y-3" noValidate>
          <Field label="Nama media" htmlFor="me-nama">
            <Input id="me-nama" value={edit.nama} onChange={(e) => setEdit({ ...edit, nama: e.target.value })} autoFocus required />
          </Field>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="PIC" htmlFor="me-pic" hint="Boleh dikosongkan.">
              <Input id="me-pic" value={edit.pic} onChange={(e) => setEdit({ ...edit, pic: e.target.value })} placeholder="Nama penanggung jawab" />
            </Field>
            <Field label="Telepon" htmlFor="me-telp" hint="Boleh dikosongkan.">
              <Input id="me-telp" value={edit.telepon} onChange={(e) => setEdit({ ...edit, telepon: e.target.value })} inputMode="tel" />
            </Field>
          </div>
          <Field label="Catatan" htmlFor="me-catatan">
            <Textarea id="me-catatan" rows={2} value={edit.catatan} onChange={(e) => setEdit({ ...edit, catatan: e.target.value })} />
          </Field>
          {editErr && (
            <p role="alert" className="border border-bad/30 bg-badSoft px-3 py-2 text-[12.5px] text-bad">{editErr}</p>
          )}
        </form>
      </Dialog>
      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        title="Tambah media"
        description="Media yang sama boleh punya kontrak di beberapa tema, tetapi hanya satu per tema."
        width="sm"
        footer={
          <>
            <Button variant="quiet" onClick={() => setOpen(false)}>Batal</Button>
            <Button variant="primary" type="submit" form="media-form" disabled={busy}>
              {busy ? 'Menyimpan' : 'Simpan media'}
            </Button>
          </>
        }
      >
        <form id="media-form" onSubmit={simpan} className="space-y-3" noValidate>
          <Field label="Nama media" htmlFor="md-nama">
            <Input id="md-nama" value={nama} onChange={(e) => setNama(e.target.value)} placeholder="cth. Katadata" autoFocus required />
          </Field>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="PIC" htmlFor="md-pic" hint="Boleh dikosongkan.">
              <Input id="md-pic" value={pic} onChange={(e) => setPic(e.target.value)} placeholder="Nama penanggung jawab" />
            </Field>
            <Field label="Telepon" htmlFor="md-telp" hint="Boleh dikosongkan.">
              <Input id="md-telp" value={telepon} onChange={(e) => setTelepon(e.target.value)} inputMode="tel" />
            </Field>
          </div>
          <Field label="Catatan" htmlFor="md-catatan">
            <Textarea id="md-catatan" rows={2} value={catatan} onChange={(e) => setCatatan(e.target.value)} placeholder="cth. Kontak utama lewat WhatsApp, jam kerja 09.00 sampai 17.00." />
          </Field>
          {err && (
            <p role="alert" className="border border-bad/30 bg-badSoft px-3 py-2 text-[12.5px] text-bad">{err}</p>
          )}
                  </form>
      </Dialog>
    </div>
  )
}

function JenisPanel({ m, reload }: { m: Master; reload: () => void }) {
  const { push } = useToast()
  const [nama, setNama] = useState('')
  const [err, setErr] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [ubahId, setUbahId] = useState<string | null>(null)
  const [ubahNama, setUbahNama] = useState('')
  const [ubahErr, setUbahErr] = useState<string | null>(null)
  const [ubahBusy, setUbahBusy] = useState(false)

  function mulaiUbah(id: string, namaLama: string) {
    setUbahId(id)
    setUbahNama(namaLama)
    setUbahErr(null)
  }

  /* A typo in a jenis slot name would follow every item that uses it, so the name
     has to be correctable without recreating the master row. */
  async function simpanUbah(e: React.FormEvent) {
    e.preventDefault()
    if (!ubahId || ubahBusy || !ubahNama.trim()) return
    setUbahErr(null)
    setUbahBusy(true)
    try {
      await api.updateJenisSlot(ubahId, ubahNama.trim())
      push('ok', 'Nama jenis slot diperbarui.')
      setUbahId(null)
      reload()
    } catch (e2) {
      setUbahErr(e2 instanceof ApiError ? e2.message : 'Nama jenis slot gagal disimpan.')
    } finally {
      setUbahBusy(false)
    }
  }

  async function tambah(e: React.FormEvent) {
    e.preventDefault()
    if (busy || !nama.trim()) return
    setErr(null)
    setBusy(true)
    try {
      await api.createJenisSlot(nama.trim())
      setNama('')
      push('ok', 'Jenis slot ditambahkan.')
      reload()
    } catch (e2) {
      setErr(e2 instanceof ApiError ? e2.message : 'Jenis slot gagal disimpan.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-3">
      <form
        onSubmit={tambah}
        className="flex flex-col gap-2 rounded-card border border-line bg-surface px-4 py-3.5 shadow-soft sm:flex-row sm:items-end"
      >
        <Field label="Jenis slot baru" htmlFor="j-nama" className="flex-1">
          <Input id="j-nama" value={nama} onChange={(e) => setNama(e.target.value)} placeholder="cth. Reels RTP" />
        </Field>
        <Button variant="primary" onClick={tambah} disabled={busy || !nama.trim()}>
          {busy ? 'Menyimpan' : 'Tambah jenis'}
        </Button>
      </form>
      {err && (
        <p role="alert" className="rounded border border-badLine bg-badSoft px-3 py-2 text-[12.5px] text-bad">{err}</p>
      )}

      {m.jenisSlot.length === 0 ? (
        <EmptyState
          title="Belum ada jenis slot"
          body="Jenis slot mempercepat pengisian item. Contohnya Artikel, Carousel, Feed, Reels Produksi, dan TikTok."
        />
      ) : (
        <div className="rounded-card border border-line bg-surface px-4 py-4 shadow-soft">
          <p className="text-[10.5px] font-semibold uppercase tracking-[0.1em] text-faint">
            {m.jenisSlot.length} jenis slot, tekan satu untuk mengubah namanya
          </p>
          <ul className="mt-2.5 flex flex-wrap gap-2">
            {m.jenisSlot.map((j) => (
              <li key={j.id}>
                <button
                  type="button"
                  onClick={() => mulaiUbah(j.id, j.nama)}
                  aria-label={`Ubah nama jenis slot ${j.nama}`}
                  className="inline-flex min-h-11 items-center rounded-full border border-line bg-surfaceSoft px-3 font-mono text-[11.5px] text-ink shadow-soft transition-colors hover:border-accent/50 hover:bg-accentSoft hover:text-accentDeep"
                >
                  {j.nama}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      {ubahId && (
        <Dialog
          open
          onClose={() => setUbahId(null)}
          title="Ubah nama jenis slot"
          description="Nama baru langsung dipakai pada item slot dan rekap berikutnya."
          width="sm"
        >
          <form id="jenis-edit-form" onSubmit={simpanUbah} className="space-y-3">
            <Field label="Nama jenis slot" htmlFor="je-nama" error={ubahErr ?? undefined}>
              <Input id="je-nama" value={ubahNama} onChange={(e) => setUbahNama(e.target.value)} autoFocus />
            </Field>
          </form>
          <div className="mt-4 flex justify-end gap-2 border-t border-lineSoft pt-3">
            <Button variant="quiet" onClick={() => setUbahId(null)}>Batal</Button>
            <Button variant="primary" type="submit" form="jenis-edit-form" disabled={ubahBusy || !ubahNama.trim()}>
              {ubahBusy ? 'Menyimpan' : 'Simpan nama'}
            </Button>
          </div>
        </Dialog>
      )}
    </div>
  )
}

function CadanganPanel() {
  const { push } = useToast()
  const [data, setData] = useState<{ daftar: Cadangan[]; folder: string } | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [minta, setMinta] = useState<string | null>(null)
  const [kata, setKata] = useState('')
  const [errPulih, setErrPulih] = useState<string | null>(null)
  const [pulihBusy, setPulihBusy] = useState(false)

  const load = useCallback(() => {
    setLoading(true)
    setError(null)
    api
      .backups()
      .then(setData)
      .catch((e) => setError(e instanceof ApiError ? e.message : 'Daftar cadangan gagal dimuat.'))
      .finally(() => setLoading(false))
  }, [])

  useEffect(load, [load])

  async function buat() {
    if (busy) return
    setBusy(true)
    try {
      const snap = await api.buatBackup()
      push('ok', `Cadangan dibuat: ${snap.nama}`)
      load()
    } catch (e) {
      push('bad', e instanceof ApiError ? e.message : 'Cadangan gagal dibuat.')
    } finally {
      setBusy(false)
    }
  }

  async function pulihkan(e: React.FormEvent) {
    e.preventDefault()
    if (!minta || pulihBusy) return
    setErrPulih(null)
    setPulihBusy(true)
    try {
      await api.pulihkanBackup(minta, kata.trim())
      /* A restore drops every session by design, so the honest end of this flow
         is a full reload: the app has to sign in against the new file. */
      window.location.reload()
    } catch (e2) {
      setErrPulih(e2 instanceof ApiError ? e2.message : 'Cadangan gagal dipulihkan.')
      setPulihBusy(false)
    }
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-col gap-2.5 rounded-card border border-line bg-surface px-4 py-3.5 shadow-soft sm:flex-row sm:items-center">
        <div className="flex-1">
          <p className="text-[13px] font-semibold text-ink">Cadangan otomatis</p>
          <p className="mt-0.5 text-[11.5px] leading-relaxed text-faint">
            Satu salinan dibuat setiap hari, dan setiap kali data dihapus atau dipulihkan. Yang
            disimpan: 30 harian, 20 manual, 15 tindakan.
          </p>
        </div>
        <Button variant="primary" onClick={buat} disabled={busy}>
          {busy ? 'Menyimpan' : 'Buat cadangan sekarang'}
        </Button>
      </div>

      {loading && (
        <div className="rounded-card border border-line bg-surface px-4 py-2 shadow-soft">
          <LoadingRows rows={3} />
        </div>
      )}

      {!loading && error && <ErrorState message={error} onRetry={load} />}

      {!loading && !error && data && data.daftar.length === 0 && (
        <EmptyState
          title="Belum ada berkas cadangan"
          body="Cadangan pertama dibuat otomatis pada penyimpanan berikutnya. Tekan Buat cadangan sekarang untuk membuatnya langsung."
        />
      )}

      {!loading && !error && data && data.daftar.length > 0 && (
        <div className="overflow-hidden rounded-card border border-line bg-surface shadow-soft">
          <div className="flex flex-wrap items-baseline gap-x-3 border-b border-lineSoft px-4 py-3">
            <h3 className="text-[13px] font-bold text-ink">Berkas cadangan</h3>
            <span className="font-mono text-[10.5px] uppercase tracking-[0.1em] text-faint">
              {data.daftar.length} berkas
            </span>
          </div>
          <ul className="divide-y divide-lineSoft">
            {data.daftar.map((c) => (
              <li
                key={c.nama}
                className="flex flex-col gap-2 px-4 py-3 hover:bg-surfaceSoft sm:flex-row sm:items-center"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[12.5px] font-semibold text-ink">{waktuCatat(c.pada)}</span>
                    <span className="rounded-full border border-line bg-chipNeutral px-2 py-0.5 font-mono text-[10px] uppercase tracking-[0.08em] text-muted">
                      {JENIS_LABEL[c.jenis]}
                    </span>
                    <span className="font-mono text-[11px] tabular-nums text-faint">
                      {(c.bytes / 1024).toFixed(0)} KB
                    </span>
                  </div>
                  <p className="mt-0.5 truncate font-mono text-[10.5px] text-faint">{c.nama}</p>
                  {c.isi ? (
                    <p className="mt-0.5 text-[11.5px] text-muted">
                      {angka(c.isi.kontrak)} kontrak · {angka(c.isi.itemSlot)} item slot ·{' '}
                      {angka(c.isi.mutasi)} catatan pemakaian
                    </p>
                  ) : (
                    <p className="mt-0.5 text-[11.5px] text-bad">
                      Berkas tidak bisa dibaca, jadi tidak bisa dipulihkan.
                    </p>
                  )}
                </div>
                <Button
                  variant="outline"
                  onClick={() => {
                    setMinta(c.nama)
                    setKata('')
                    setErrPulih(null)
                  }}
                  disabled={!c.isi}
                  aria-label={`Pulihkan cadangan ${waktuCatat(c.pada)}`}
                >
                  Pulihkan
                </Button>
              </li>
            ))}
          </ul>
          <p className="border-t border-lineSoft bg-surfaceSoft px-4 py-2.5 text-[11px] text-faint">
            Tersimpan di <span className="font-mono">{data.folder}</span>
          </p>
        </div>
      )}

      {minta && (
        <Dialog
          open
          onClose={() => setMinta(null)}
          title="Pulihkan cadangan ini?"
          description="Seluruh data yang ada sekarang diganti dengan isi berkas cadangan. Keadaan sebelum pemulihan disimpan lebih dulu sebagai cadangan baru."
          width="md"
        >
          <p className="rounded border border-warnLine bg-warnSoft px-3 py-2.5 text-[12px] leading-relaxed text-warnText">
            Setelah dipulihkan, semua sesi masuk berakhir. Anda akan diminta masuk lagi dengan email
            dan kata sandi yang tersimpan di dalam berkas cadangan itu.
          </p>
          <form id="pulih-form" onSubmit={pulihkan} className="mt-3">
            <Field
              label="Ketik PULIHKAN untuk melanjutkan"
              htmlFor="pl-kata"
              hint="Huruf besar atau kecil sama saja."
              error={errPulih ?? undefined}
            >
              <Input id="pl-kata" value={kata} onChange={(e) => setKata(e.target.value)} autoFocus />
            </Field>
            <p className="mt-2 truncate font-mono text-[10.5px] text-faint">{minta}</p>
          </form>
          <div className="mt-4 flex justify-end gap-2 border-t border-lineSoft pt-3">
            <Button variant="quiet" onClick={() => setMinta(null)}>
              Batal
            </Button>
            <Button
              variant="danger"
              type="submit"
              form="pulih-form"
              disabled={pulihBusy || kata.trim().toUpperCase() !== 'PULIHKAN'}
            >
              {pulihBusy ? 'Memulihkan' : 'Pulihkan data'}
            </Button>
          </div>
        </Dialog>
      )}
    </div>
  )
}

function KesiapanPanel() {
  const [status, setStatus] = useState<{ sandiBawaanAktif: boolean } | null>(null)
  const [backup, setBackup] = useState<Cadangan | null>(null)
  const [backupChecked, setBackupChecked] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const https = window.location.protocol === 'https:'

  const load = useCallback(() => {
    setLoading(true)
    setError(null)
    Promise.all([api.readiness(), api.backups()])
      .then(([readiness, backups]) => {
        setStatus(readiness)
        setBackup(backups.daftar
          .filter((row) => (row.isi?.users ?? 0) > 0)
          .sort((a, b) => (a.pada < b.pada ? 1 : -1))[0] ?? null)
        setBackupChecked(true)
      })
      .catch((e) => setError(e instanceof ApiError ? e.message : 'Pemeriksaan kesiapan gagal dimuat.'))
      .finally(() => setLoading(false))
  }, [])

  useEffect(load, [load])

  const rows = [
    {
      title: 'Kata sandi bawaan',
      ready: status ? !status.sandiBawaanAktif : false,
      detail: status?.sandiBawaanAktif
        ? 'Masih ada akun yang belum mengganti kata sandi awal. Minta setiap admin menggantinya melalui menu Akun.'
        : 'Tidak ada akun yang terdeteksi masih memakai kata sandi awal.',
    },
    {
      title: 'Koneksi HTTPS',
      ready: https,
      detail: https
        ? 'Halaman ini dibuka melalui HTTPS.'
        : 'Halaman ini dibuka melalui HTTP. Aktifkan HTTPS pada alamat aplikasi sebelum digunakan rutin.',
    },
    {
      title: 'Cadangan lokal',
      ready: backupChecked && backup !== null,
      detail: loading
        ? 'Memeriksa berkas cadangan…'
        : backup
          ? `Cadangan valid terbaru: ${waktuCatat(backup.pada)} (${backup.nama}).`
          : backupChecked
            ? 'Belum ada cadangan lokal yang dapat dipulihkan. Buat cadangan dari tab Cadangan.'
            : 'Status cadangan lokal belum dapat dipastikan karena pemeriksaan gagal.',
    },
    {
      title: 'Salinan di luar perangkat',
      ready: false,
      detail: 'Belum dapat diverifikasi oleh aplikasi. Pastikan folder data/backups disalin berkala ke perangkat atau penyimpanan terpisah.',
    },
  ]

  return (
    <div className="space-y-3">
      <section className="rounded-card border border-line bg-surface px-4 py-3.5 shadow-soft">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h3 className="text-[13px] font-bold text-ink">Pemeriksaan operasional</h3>
            <p className="mt-0.5 text-[11.5px] text-faint">Status ini membantu menemukan langkah persiapan, bukan menggantikan pemeriksaan deployment.</p>
          </div>
          <Button variant="quiet" size="sm" onClick={load} disabled={loading}>Periksa lagi</Button>
        </div>
        {loading && <div className="mt-3"><LoadingRows rows={2} /></div>}
        {!loading && error && <div className="mt-3"><ErrorState message={error} onRetry={load} /></div>}
        {!loading && !error && (
          <ul className="mt-3 divide-y divide-lineSoft">
            {rows.map((row) => (
              <li key={row.title} className="flex gap-3 py-3 first:pt-1 last:pb-1">
                <span
                  aria-label={row.ready ? 'Siap' : 'Perlu perhatian'}
                  className={cx('mt-0.5 inline-flex h-5 shrink-0 items-center rounded-full px-2 text-[10px] font-bold', row.ready ? 'bg-goodSoft text-good' : 'bg-warnSoft text-warn')}
                >
                  {row.ready ? 'Siap' : row.title === 'Salinan di luar perangkat' ? 'Perlu konfirmasi manual' : 'Perlu perhatian'}
                </span>
                <div>
                  <p className="text-[12.5px] font-semibold text-ink">{row.title}</p>
                  <p className="mt-0.5 text-[11.5px] leading-relaxed text-muted">{row.detail}</p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
      <p className="max-w-[74ch] text-[11.5px] leading-relaxed text-faint">
        Status HTTPS mengikuti alamat yang sedang dibuka di browser. Status cadangan lokal hanya memeriksa berkas yang terbaca; salinan eksternal tetap perlu dipastikan oleh pengelola.
      </p>
    </div>
  )
}

export default function IndukPage() {
  const [master, setMaster] = useState<Master | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [tab, setTab] = useState<Tab>('tema')

  const load = useCallback(() => {
    setLoading(true)
    setError(null)
    api
      .master()
      .then(setMaster)
      .catch((e) => setError(e instanceof ApiError ? e.message : 'Database gagal dimuat.'))
      .finally(() => setLoading(false))
  }, [])

  useEffect(load, [load])

  const aktif = TABS.find((t) => t.id === tab)!

  return (
    <>
      <PageHead
        kicker="Database"
        title="Tema, media, dan jenis slot"
        intro="Data acuan yang dipakai saat membuat kontrak. Perubahan di sini berlaku untuk semua kontrak."
      />

      <div className="mx-auto max-w-[1280px] px-4 py-5 sm:px-6">
        <div className="flex flex-col gap-1">
          <div
            role="tablist"
            aria-label="Jenis data pada database"
            className="inline-flex w-full max-w-md gap-1 self-start rounded-full border border-line bg-surfaceInset p-1"
          >
            {TABS.map((t, i) => (
              <button
                key={t.id}
                role="tab"
                type="button"
                id={`tab-${t.id}`}
                aria-selected={tab === t.id}
                aria-controls={`panel-${t.id}`}
                tabIndex={tab === t.id ? 0 : -1}
                onClick={() => setTab(t.id)}
                onKeyDown={(e) => {
                  if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return
                  e.preventDefault()
                  const next = TABS[(i + (e.key === 'ArrowRight' ? 1 : TABS.length - 1)) % TABS.length]
                  setTab(next.id)
                  document.getElementById(`tab-${next.id}`)?.focus()
                }}
                className={cx(
                  'min-h-11 flex-1 rounded-full px-2.5 text-[12px] font-semibold transition-colors sm:min-h-9 sm:px-3 sm:text-[12.5px]',
                  tab === t.id
                    ? 'bg-surface text-ink shadow-soft'
                    : 'text-muted hover:text-ink',
                )}
              >
                {t.label}
              </button>
            ))}
          </div>

          <p className="text-[11.5px] text-faint">{aktif.hint}</p>
        </div>

        <div
          className="mt-4"
          role="tabpanel"
          id={`panel-${tab}`}
          aria-labelledby={`tab-${tab}`}
          tabIndex={0}
        >
          {tab === 'cadangan' ? (
            <CadanganPanel />
          ) : tab === 'kesiapan' ? (
            <KesiapanPanel />
          ) : (
            <>
              {loading && <LoadingRows rows={4} />}
              {!loading && error && <ErrorState message={error} onRetry={load} />}
              {!loading && !error && master && (
                <>
                  {tab === 'tema' && <TemaPanel m={master} reload={load} />}
                  {tab === 'media' && <MediaPanel m={master} reload={load} />}
                  {tab === 'jenis' && <JenisPanel m={master} reload={load} />}
                </>
              )}
            </>
          )}
        </div>
      </div>
    </>
  )
}
