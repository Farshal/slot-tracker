import { randomUUID } from 'node:crypto'
import fs from 'node:fs'
import {
  DATA_DIR, DB_FILE, buatSnapshot, bacaBackupTerbaruValid, snapshotHarian, tulisAtomik,
} from './backup.js'

/* Re-exported so callers keep importing store paths from the store. */
export { DATA_DIR }

const EMPTY = {
  users: [],
  tema: [],
  media: [],
  jenisSlot: [],
  kontrak: [],
  itemSlot: [],
  mutasi: [],
  logKontrak: [],
  meta: { seeded: false },
}

export function uid(prefix) {
  return `${prefix}-${randomUUID().slice(0, 8)}`
}

export function todayISO() {
  const d = new Date()
  const off = d.getTimezoneOffset()
  return new Date(d.getTime() - off * 60000).toISOString().slice(0, 10)
}

let db = null

/* Snapshotting on every save would be wasteful, so the daily copy is attempted
   at most once an hour. Worst case a snapshot is one hour late, which is fine
   for a once-a-day safety net. */
let cekHarian = 0
function cadanganHarian() {
  if (Date.now() - cekHarian < 3600_000) return
  cekHarian = Date.now()
  try {
    snapshotHarian()
  } catch (err) {
    /* A backup problem must never block a user's save. */
    console.error('cadangan harian gagal:', err.message)
  }
}

export function load() {
  if (db) return db
  fs.mkdirSync(DATA_DIR, { recursive: true })
  if (fs.existsSync(DB_FILE)) {
    try {
      /* Spread a clone, not EMPTY itself: a collection missing from an older
         db.json would otherwise share EMPTY's array, and rows pushed into it
         would survive reset() as ghosts. */
      db = { ...structuredClone(EMPTY), ...JSON.parse(fs.readFileSync(DB_FILE, 'utf8')) }
    } catch (err) {
      /* A corrupt file used to become an empty register, which looked like data
         loss and then got written over by the next save. Recuperating the newest
         readable snapshot keeps the register usable instead. */
      const pulih = bacaBackupTerbaruValid()
      if (pulih) {
        console.error(
          `db.json rusak (${err.message}), memakai cadangan ${pulih.nama}`,
        )
        db = { ...structuredClone(EMPTY), ...JSON.parse(pulih.teks) }
        /* Keep the broken file for inspection instead of overwriting it. */
        try {
          fs.copyFileSync(DB_FILE, `${DB_FILE}.rusak-${Date.now()}`)
        } catch {
          /* Best effort: the register already recovered. */
        }
      } else {
        console.error('db.json rusak, memakai basis data kosong:', err.message)
        db = structuredClone(EMPTY)
      }
    }
  } else {
    db = structuredClone(EMPTY)
    save()
  }
  return db
}

let writing = false
export function save() {
  if (!db || writing) return
  writing = true
  try {
    tulisAtomik(JSON.stringify(db, null, 2))
    cadanganHarian()
  } finally {
    writing = false
  }
}

/* Drops the in-memory cache so the next read comes from disk. Used after a
   restore, because the file on disk has been replaced under a running process. */
export function lupakan() {
  db = null
}

/* Snapshot taken immediately before something destructive. Called by the routes
   rather than by reset(), so the reason in the filename says what is about to
   change. */
export function cadangkan(alasan) {
  try {
    return buatSnapshot(alasan)
  } catch (err) {
    console.error(`cadangan "${alasan}" gagal:`, err.message)
    return null
  }
}

export function reset() {
  cadangkan('sebelum-reset')
  db = structuredClone(EMPTY)
  save()
  return db
}

// ---------- contract audit ----------

/* Field names the audit trail reports on. Anything not listed here (ids, tema and
   media links, timestamps) is structural and never shown as a human edit. */
const FIELD_LABEL = {
  nomor: 'Nomor kontrak',
  tglMulai: 'Tanggal mulai',
  tglBerakhir: 'Tanggal berakhir',
  nilai: 'Nilai kontrak',
  catatan: 'Catatan',
  /* A plain boolean, rendered as Diarsipkan / Aktif in the panel. */
  diarsipkan: 'Status arsip',
}

export function fieldLabel(field) {
  return FIELD_LABEL[field] ?? field
}

/* Returns one entry per field that actually changed. Comparing raw values keeps
   this honest: a save that rewrites the same string is not an edit. */
export function diffKontrak(before, after) {
  const out = []
  for (const f of Object.keys(FIELD_LABEL)) {
    const a = before?.[f] ?? null
    const b = after?.[f] ?? null
    if (a !== b) out.push({ field: f, dari: a, ke: b })
  }
  return out
}

/**
 * Appends one audit row. The tema and media names are copied in on purpose: a
 * tema can be renamed later, and a deleted contract still has to be readable in
 * the trail. Callers run save() themselves so the row lands in the same write.
 */
export function recordKontrak({ kontrak, temaNama = '', mediaNama = '', aksi, perubahan = [], oleh }) {
  const d = load()
  const row = {
    id: uid('log'),
    kontrakId: kontrak.id,
    temaNama,
    mediaNama,
    nomor: kontrak.nomor ?? '',
    aksi,
    perubahan,
    oleh,
    pada: new Date().toISOString(),
  }
  d.logKontrak.push(row)
  return row
}

export function kontrakLogFor(kontrakId) {
  const d = load()
  return d.logKontrak
    .filter((l) => l.kontrakId === kontrakId)
    .sort((a, b) => (a.pada === b.pada ? 0 : a.pada < b.pada ? 1 : -1))
}

// ---------- derivations ----------

export function itemState(item, mutasi, untilDate) {
  const rows = mutasi.filter(
    (m) => m.itemSlotId === item.id && (!untilDate || m.tanggal <= untilDate),
  )
  let kuota = item.kuotaAwal
  let pakai = 0
  let kembali = 0
  for (const m of rows) {
    if (m.tipe === 'kuota') kuota += m.jumlah
    else if (m.tipe === 'pakai') pakai += m.jumlah
    else if (m.tipe === 'kembali') kembali += m.jumlah
  }
  const terpakai = pakai - kembali
  return { kuota, terpakai, sisa: kuota - terpakai }
}

export function pendingEvidence(data) {
  const kontrakById = new Map((data.kontrak ?? []).map((k) => [k.id, k]))
  const temaById = new Map((data.tema ?? []).map((t) => [t.id, t]))
  const mediaById = new Map((data.media ?? []).map((m) => [m.id, m]))
  const itemById = new Map((data.itemSlot ?? []).map((i) => [i.id, i]))

  return (data.mutasi ?? []).flatMap((m) => {
    if (m.tipe !== 'pakai' || m.link || m.bukti) return []
    const item = itemById.get(m.itemSlotId)
    const kontrak = item && kontrakById.get(item.kontrakId)
    if (!kontrak || kontrak.diarsipkan) return []
    const tema = temaById.get(kontrak.temaId)
    const media = mediaById.get(kontrak.mediaId)
    return [{
      id: m.id,
      contractId: kontrak.id,
      mediaNama: media?.nama ?? 'Media dihapus',
      temaNama: tema?.nama ?? 'Tema dihapus',
      itemDeskripsi: item.deskripsi,
      judul: m.judul ?? '',
      jumlah: m.jumlah,
      tanggal: m.tanggal,
      oleh: m.oleh ?? '',
    }]
  }).sort((a, b) => (a.tanggal === b.tanggal ? 0 : a.tanggal < b.tanggal ? 1 : -1))
}

export function attachEvidence(data, { mutationId, link, bukti, oleh, pada }) {
  const mutation = (data.mutasi ?? []).find((m) => m.id === mutationId)
  if (!mutation) return { error: 'not-found' }
  if (mutation.tipe !== 'pakai') return { error: 'not-usage' }
  mutation.link = link
  mutation.bukti = bukti
  mutation.buktiDilengkapiOleh = oleh
  mutation.buktiDilengkapiPada = pada
  return { mutation }
}

export function readinessSummary(users) {
  return { sandiBawaanAktif: (users ?? []).some((user) => !user.gantiSandiPada) }
}

export function localBackupReadiness(backups) {
  const valid = (backups ?? []).filter((backup) => backup.isi?.users > 0)
  return {
    ada: valid.length > 0,
    terbaru: valid.sort((a, b) => (a.pada < b.pada ? 1 : -1))[0] ?? null,
  }
}

export function daysBetween(aISO, bISO) {
  const a = Date.parse(`${aISO}T00:00:00`)
  const b = Date.parse(`${bISO}T00:00:00`)
  return Math.round((b - a) / 86400000)
}

export function contractStatus(k, today = todayISO()) {
  if (!k.tglMulai || !k.tglBerakhir) return 'tanpa-tanggal'
  if (today < k.tglMulai) return 'akan-datang'
  if (today > k.tglBerakhir) return 'berakhir'
  if (daysBetween(today, k.tglBerakhir) <= 7) return 'hampir-berakhir'
  return 'aktif'
}

// ---------- read model ----------

export function buildOverview(untilDate, source) {
  const d = source ?? load()
  const until = untilDate || null
  const temas = [...d.tema]
    .filter((t) => !t.diarsipkan)
    .sort((a, b) => a.urutan - b.urutan || a.nama.localeCompare(b.nama))

  const kontrakAktif = d.kontrak.filter((k) => !k.diarsipkan)
  const jenisNama = new Map(d.jenisSlot.map((j) => [j.id, j.nama]))

  const temaOut = temas.map((t) => {
    const ks = kontrakAktif.filter((k) => k.temaId === t.id)
    let kuota = 0
    let terpakai = 0
    const kontrak = ks.map((k) => {
      const media = d.media.find((m) => m.id === k.mediaId)
      const items = d.itemSlot
        .filter((i) => i.kontrakId === k.id)
        .sort((a, b) => a.urutan - b.urutan)
        .map((i) => {
          const st = itemState(i, d.mutasi, until)
          kuota += st.kuota
          terpakai += st.terpakai
          /* The chart legend needs the jenis name, not its id, so resolve it
             once here instead of shipping the master list to the dashboard. */
          return { ...i, jenisNama: i.jenisSlotId ? (jenisNama.get(i.jenisSlotId) ?? '') : '', ...st }
        })
      const kKuota = items.reduce((s, i) => s + i.kuota, 0)
      const kTerpakai = items.reduce((s, i) => s + i.terpakai, 0)
      return {
        ...k,
        mediaNama: media?.nama ?? 'Media dihapus',
        mediaPic: media?.pic ?? '',
        mediaTelepon: media?.telepon ?? '',
        status: contractStatus(k),
        sisaHari: k.tglBerakhir ? daysBetween(todayISO(), k.tglBerakhir) : null,
        items,
        kuota: kKuota,
        terpakai: kTerpakai,
        sisa: kKuota - kTerpakai,
      }
    })
    kontrak.sort((a, b) => {
      const order = { 'hampir-berakhir': 0, aktif: 1, 'akan-datang': 2, berakhir: 3, 'tanpa-tanggal': 4 }
      return order[a.status] - order[b.status] || a.mediaNama.localeCompare(b.mediaNama)
    })
    return { ...t, kontrak, kuota, terpakai, sisa: kuota - terpakai }
  })

  const totalKuota = temaOut.reduce((s, t) => s + t.kuota, 0)
  const totalTerpakai = temaOut.reduce((s, t) => s + t.terpakai, 0)

  const nearing = []
  for (const t of temaOut)
    for (const k of t.kontrak)
      if (k.status === 'hampir-berakhir') nearing.push({ ...k, temaNama: t.nama })

  /* Archived contracts leave the active register. They are returned separately so the
     list can show them and restore one, instead of stranding it out of reach. */
  const arsip = d.kontrak
    .filter((k) => k.diarsipkan)
    .map((k) => {
      const tema = d.tema.find((t) => t.id === k.temaId)
      const media = d.media.find((m) => m.id === k.mediaId)
      const items = d.itemSlot
        .filter((i) => i.kontrakId === k.id)
        .sort((a, b) => a.urutan - b.urutan)
        .map((i) => ({ ...i, ...itemState(i, d.mutasi, until) }))
      const kuota = items.reduce((s, i) => s + i.kuota, 0)
      const terpakai = items.reduce((s, i) => s + i.terpakai, 0)
      return {
        ...k,
        temaNama: tema?.nama ?? 'Tema dihapus',
        mediaNama: media?.nama ?? 'Media dihapus',
        mediaPic: media?.pic ?? '',
        mediaTelepon: media?.telepon ?? '',
        status: contractStatus(k),
        sisaHari: k.tglBerakhir ? daysBetween(todayISO(), k.tglBerakhir) : null,
        items,
        kuota,
        terpakai,
        sisa: kuota - terpakai,
      }
    })
    .sort((a, b) => a.mediaNama.localeCompare(b.mediaNama))

  const exhausted = []
  const over = []
  for (const t of temaOut)
    for (const k of t.kontrak)
      for (const i of k.items) {
        if (i.sisa === 0) exhausted.push({ ...i, mediaNama: k.mediaNama, temaNama: t.nama, kontrakId: k.id })
        if (i.sisa < 0) over.push({ ...i, mediaNama: k.mediaNama, temaNama: t.nama, kontrakId: k.id })
      }

  return {
    today: todayISO(),
    until,
    stats: {
      totalKuota,
      totalTerpakai,
      totalSisa: totalKuota - totalTerpakai,
      kontrak: temaOut.reduce((s, t) => s + t.kontrak.length, 0),
      kontrakAktif: temaOut.reduce(
        (s, t) => s + t.kontrak.filter((k) => k.status === 'aktif' || k.status === 'hampir-berakhir').length,
        0,
      ),
      itemSelesai: temaOut.reduce(
        (s, t) => s + t.kontrak.reduce((n, k) => n + k.items.filter((i) => i.sisa === 0).length, 0),
        0,
      ),
      itemTotal: temaOut.reduce((s, t) => s + t.kontrak.reduce((n, k) => n + k.items.length, 0), 0),
    },
    tema: temaOut,
    nearing: nearing.sort((a, b) => a.sisaHari - b.sisaHari),
    exhausted,
    over,
    arsip,
    pendingEvidence: pendingEvidence(d),
  }
}

/* ---------- trend ---------- */

function bulanDari(iso) {
  return (iso || '').slice(0, 7)
}

function geserBulan(ym, n) {
  const [y, m] = ym.split('-').map(Number)
  const idx = y * 12 + (m - 1) + n
  return `${Math.floor(idx / 12)}-${String((idx % 12) + 1).padStart(2, '0')}`
}

/**
 * Cumulative slot usage per month, one series per tema. The value at each month
 * is everything used up to and including that month, so the line can be read as
 * "how much of the contract has been spent by then" instead of a spike chart
 * that says nothing. Deltas before the window are folded into the starting
 * point, otherwise every line would begin at zero and lie.
 */
export function buildTrend(bulan = 6) {
  const d = load()
  const today = todayISO()
  const jumlah = Math.min(24, Math.max(1, Number(bulan) || 6))
  const months = []
  for (let i = jumlah - 1; i >= 0; i--) months.push(geserBulan(bulanDari(today), -i))

  const temaAktif = [...d.tema]
    .filter((t) => !t.diarsipkan)
    .sort((a, b) => a.urutan - b.urutan || a.nama.localeCompare(b.nama))

  const temaKontrak = new Map(d.kontrak.map((k) => [k.id, k.temaId]))
  const itemTema = new Map()
  for (const i of d.itemSlot) itemTema.set(i.id, temaKontrak.get(i.kontrakId) ?? null)

  /* Signed movement per tema per month. A return is negative: it puts a slot back. */
  const gerak = new Map()
  const aktivitas = new Map(months.map((m) => [m, { pakai: 0, kembali: 0 }]))
  for (const m of d.mutasi) {
    if (m.tipe === 'kuota') continue
    const ym = bulanDari(m.tanggal)
    if (!ym) continue
    const tanda = m.tipe === 'pakai' ? 1 : -1
    const temaId = itemTema.get(m.itemSlotId)
    if (temaId) {
      const kunci = `${temaId}|${ym}`
      gerak.set(kunci, (gerak.get(kunci) ?? 0) + tanda * m.jumlah)
    }
    if (aktivitas.has(ym)) {
      const a = aktivitas.get(ym)
      if (m.tipe === 'pakai') a.pakai += m.jumlah
      else a.kembali += m.jumlah
    }
  }

  const awal = months[0]
  const series = temaAktif.map((t) => {
    let berjalan = 0
    for (const [kunci, nilai] of gerak) {
      const [temaId, ym] = kunci.split('|')
      if (temaId === t.id && ym < awal) berjalan += nilai
    }
    const points = months.map((ym) => {
      berjalan += gerak.get(`${t.id}|${ym}`) ?? 0
      return { month: ym, terpakai: berjalan }
    })
    const kuota = d.itemSlot
      .filter((i) => temaKontrak.get(i.kontrakId) === t.id)
      .reduce((s, i) => {
        const kt = d.mutasi.filter((m) => m.itemSlotId === i.id && m.tipe === 'kuota')
        return s + i.kuotaAwal + kt.reduce((n, m) => n + m.jumlah, 0)
      }, 0)
    return { id: t.id, nama: t.nama, kuota, points }
  })

  const total = months.map((ym) => ({
    month: ym,
    terpakai: series.reduce((s, t) => s + (t.points.find((p) => p.month === ym)?.terpakai ?? 0), 0),
  }))

  return {
    today,
    months,
    tema: series,
    total,
    aktivitas: months.map((m) => ({ month: m, ...aktivitas.get(m) })),
    totalKuota: series.reduce((s, t) => s + t.kuota, 0),
  }
}

export function buildRecap({ until, temaIds, hideEnded }) {
  const d = load()
  const untilDate = until || todayISO()
  const allow = temaIds && temaIds.length ? new Set(temaIds) : null
  const temas = [...d.tema]
    .filter((t) => !t.diarsipkan && (!allow || allow.has(t.id)))
    .sort((a, b) => a.urutan - b.urutan || a.nama.localeCompare(b.nama))

  const blocks = []
  for (const t of temas) {
    const rows = []
    for (const k of d.kontrak.filter((c) => c.temaId === t.id && !c.diarsipkan)) {
      if (hideEnded && contractStatus(k, untilDate) === 'berakhir') continue
      const media = d.media.find((m) => m.id === k.mediaId)
      const items = d.itemSlot
        .filter((i) => i.kontrakId === k.id)
        .sort((a, b) => a.urutan - b.urutan)
      const lines = items.map((i) => {
        const st = itemState(i, d.mutasi, untilDate)
        return { deskripsi: i.deskripsi, kuota: st.kuota, sisa: st.sisa }
      })
      if (!lines.length) continue
      rows.push({ media: media?.nama ?? 'Media dihapus', lines })
    }
    if (rows.length) blocks.push({ tema: t.nama, rows })
  }
  return { tanggal: untilDate, blocks }
}

export function formatRecapText({ tanggal, blocks }) {
  const bulan = [
    'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
    'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
  ]
  const [y, m, dd] = tanggal.split('-')
  const judul = `*Sisa Slot per ${dd} ${bulan[Number(m) - 1]} ${y}*`
  const out = [judul]
  for (const b of blocks) {
    out.push('')
    out.push(`*${b.tema}*`)
    b.rows.forEach((r, idx) => {
      out.push(`*${idx + 1}. ${r.media}*`)
      for (const l of r.lines) out.push(`- ${l.kuota} ${l.deskripsi}: sisa ${l.sisa}`)
    })
  }
  return out.join('\n')
}
