import express from 'express'
import cookieParser from 'cookie-parser'
import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto'
import {
  load, save, uid, todayISO, buildOverview, buildRecap, formatRecapText,
  itemState, reset, diffKontrak, recordKontrak, kontrakLogFor, attachEvidence, readinessSummary,
  cadangkan, lupakan, buildTrend,
} from './db.js'
import { daftar, buatSnapshot, pulihkan, snapshotHarian, BACKUP_DIR } from './backup.js'
import {
  simpanBukti, bacaBukti, hapusBukti, adaBukti, sapuBukti,
} from './bukti.js'
import { seedDemo } from './seed.js'
import {
  securityHeaders, loginThrottle, sameOriginOnly, take, takeDate, takeUrl, LIMITS,
} from './security.js'

const PORT = process.env.PORT || 5181
const app = express()

/* A05: the Express banner advertises the framework version to anyone probing. */
app.disable('x-powered-by')
app.use(securityHeaders)
app.use(express.json({ limit: '256kb' }))
/* Evidence images arrive as raw bytes, never JSON: base64 would inflate a 2 MB
   screenshot into 2.7 MB of text. Only the three formats the UI offers are
   parsed, and bukti.js checks the magic bytes before anything is written. */
app.use('/api/bukti', express.raw({
  type: ['image/png', 'image/jpeg', 'image/webp'],
  limit: '6mb',
}))
app.use(cookieParser())
/* A04: every mutating route is cookie-authenticated, so it also has to prove the
   request came from this origin. */
app.use('/api', sameOriginOnly)

const SESSION_COOKIE = 'ms_session'
const DEMO_PASSWORD = 'kontrak2026'
/* A02: sessions older than twelve hours stop working, so a stolen token has a
   shelf life. The register is used in bursts during office hours, never
   overnight, so this never interrupts real work. */
const SESSION_TTL_MS = 12 * 60 * 60 * 1000

function hash(password, salt) {
  return scryptSync(password, salt, 64).toString('hex')
}

/* Pre-computed once so the "unknown email" path costs the same as the real one. */
const DUMMY_SALT = randomBytes(16).toString('hex')
const DUMMY_HASH = hash(randomBytes(32).toString('hex'), DUMMY_SALT)

/**
 * Contract value, in rupiah, as a non-negative integer or null. Anything that is
 * not a finite number inside a sane range is treated as absent rather than
 * written to the store as NaN.
 */
function nilaiAngka(value) {
  if (value === '' || value === null || value === undefined) return null
  const n = Number(value)
  if (!Number.isFinite(n) || n < 0 || n > 1e15) return null
  return Math.trunc(n)
}

function makeUser(nama, email) {
  const salt = randomBytes(16).toString('hex')
  return {
    id: uid('usr'), nama, email: email.toLowerCase(), salt,
    hash: hash(DEMO_PASSWORD, salt), dibuatPada: new Date().toISOString(),
  }
}

export function ensureUsers() {
  const d = load()
  if (d.users.length) return
  d.users = [
    makeUser('Farshal Rauzani Yuzka', 'fyuzka@gmail.com'),
    makeUser('Admin Media 2', 'admin2@kontrak.local'),
    makeUser('Admin Media 3', 'admin3@kontrak.local'),
    makeUser('Admin Media 4', 'admin4@kontrak.local'),
    makeUser('Admin Media 5', 'admin5@kontrak.local'),
    makeUser('Admin Media 6', 'admin6@kontrak.local'),
    makeUser('Admin Media 7', 'admin7@kontrak.local'),
    makeUser('Admin Media 8', 'admin8@kontrak.local'),
    makeUser('Admin Media 9', 'admin9@kontrak.local'),
  ]
  d.sessions = []
  save()
}

// ---------- auth ----------

/* A02: a session that has aged past the TTL is dropped on read, not on a timer,
   so a stale token can never be validated even if the process never restarts. */
function currentUser(req) {
  const token = req.cookies?.[SESSION_COOKIE]
  if (!token) return null
  const d = load()
  const session = (d.sessions ?? []).find((x) => x.token === token)
  if (!session) return null
  const umur = Date.now() - Date.parse(session.dibuatPada ?? 0)
  if (!Number.isFinite(umur) || umur > SESSION_TTL_MS) {
    d.sessions = (d.sessions ?? []).filter((x) => x.token !== token)
    save()
    return null
  }
  return d.users.find((u) => u.id === session.userId) ?? null
}

function requireAuth(req, res, next) {
  const u = currentUser(req)
  if (!u) return res.status(401).json({ error: 'Sesi berakhir. Silakan masuk kembali.' })
  req.user = u
  next()
}

function sandiMasihBawaan(user) {
  return !user.gantiSandiPada
}

/**
 * A07: one message for every failure. Telling a stranger whether an address is
 * registered turns the login form into a staff directory, so unknown email and
 * wrong password are indistinguishable, and the hash is still computed for an
 * unknown address so the response time does not leak it either.
 */
const AUTH_FAILED = 'Email atau kata sandi tidak cocok. Periksa kembali, lalu coba lagi.'

app.post('/api/auth/login', loginThrottle, (req, res) => {
  const email = take(req.body?.email, LIMITS.email)
  const password = req.body?.password
  if (email === null || typeof password !== 'string' || !email || !password) {
    return res.status(400).json({ error: 'Email dan kata sandi wajib diisi.' })
  }
  if (password.length > LIMITS.password) {
    return res.status(400).json({ error: 'Email dan kata sandi wajib diisi.' })
  }

  const d = load()
  const user = d.users.find((u) => u.email === email.toLowerCase())

  /* Burning a hash on a missing account keeps the timing of both paths equal. */
  const salt = user?.salt ?? DUMMY_SALT
  const attempt = Buffer.from(hash(password, salt), 'hex')
  const expected = Buffer.from(user?.hash ?? DUMMY_HASH, 'hex')
  const cocok = attempt.length === expected.length && timingSafeEqual(attempt, expected)

  if (!user || !cocok) return res.status(401).json({ error: AUTH_FAILED })

  const token = randomBytes(32).toString('hex')
  d.sessions = (d.sessions ?? []).filter(
    (s) => Date.now() - Date.parse(s.dibuatPada ?? 0) <= SESSION_TTL_MS,
  )
  d.sessions.push({ token, userId: user.id, dibuatPada: new Date().toISOString() })
  save()

  /* A02: httpOnly keeps it out of document.cookie, sameSite=strict keeps it off
     cross-site requests, and secure is on whenever the request arrived over TLS
     so local http development still works. */
  res.cookie(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: 'strict',
    secure: req.secure || req.get('x-forwarded-proto') === 'https',
    path: '/',
    maxAge: SESSION_TTL_MS,
  })
  res.json({ user: { id: user.id, nama: user.nama, email: user.email } })
})

app.get('/api/admin/readiness', requireAuth, (_req, res) => {
  const d = load()
  res.json(readinessSummary(d.users))
})

app.post('/api/auth/logout', (req, res) => {
  const token = req.cookies?.[SESSION_COOKIE]
  if (token) {
    const d = load()
    d.sessions = (d.sessions ?? []).filter((s) => s.token !== token)
    save()
  }
  res.clearCookie(SESSION_COOKIE, { path: '/' })
  res.json({ ok: true })
})

app.get('/api/auth/me', (req, res) => {
  const u = currentUser(req)
  if (!u) return res.status(401).json({ error: 'Belum masuk.' })
  res.json({ user: { id: u.id, nama: u.nama, email: u.email } })
})

// ---------- overview ----------

app.get('/api/overview', requireAuth, (req, res) => {
  res.json(buildOverview(req.query.until))
})

/* Separate from /overview because the trend is only needed by the dashboard and
   recomputing it on every register refresh would be wasted work. */
app.get('/api/trend', requireAuth, (req, res) => {
  res.json(buildTrend(req.query.bulan))
})

app.get('/api/recap', requireAuth, (req, res) => {
  const until = req.query.until || todayISO()
  const temaIds = req.query.tema ? String(req.query.tema).split(',').filter(Boolean) : null
  const hideEnded = req.query.hideEnded !== '0'
  const data = buildRecap({ until, temaIds, hideEnded })
  res.json({ ...data, text: formatRecapText(data) })
})

// ---------- master data ----------

app.get('/api/master', requireAuth, (req, res) => {
  const d = load()
  res.json({
    tema: [...d.tema].sort((a, b) => a.urutan - b.urutan || a.nama.localeCompare(b.nama)),
    media: [...d.media].sort((a, b) => a.nama.localeCompare(b.nama)),
    jenisSlot: d.jenisSlot,
  })
})

app.post('/api/tema', requireAuth, (req, res) => {
  const nama = take(req.body?.nama, LIMITS.nama)
  if (nama === null) return res.status(400).json({ error: `Nama tema maksimal ${LIMITS.nama} karakter.` })
  if (!nama) return res.status(400).json({ error: 'Nama tema wajib diisi.' })
  const d = load()
  if (d.tema.some((t) => t.nama.toLowerCase() === nama.toLowerCase() && !t.diarsipkan)) {
    return res.status(409).json({ error: 'Tema dengan nama itu sudah ada.' })
  }
  const urutan = d.tema.reduce((m, t) => Math.max(m, t.urutan), 0) + 1
  const tema = { id: uid('tema'), nama, urutan, diarsipkan: false }
  d.tema.push(tema)
  save()
  res.status(201).json(tema)
})

app.put('/api/tema/:id', requireAuth, (req, res) => {
  const d = load()
  const t = d.tema.find((x) => x.id === req.params.id)
  if (!t) return res.status(404).json({ error: 'Tema tidak ditemukan.' })
  const { nama, urutan, diarsipkan } = req.body ?? {}
  if (nama !== undefined) {
    const bersih = take(nama, LIMITS.nama)
    if (bersih === null) return res.status(400).json({ error: `Nama tema maksimal ${LIMITS.nama} karakter.` })
    if (!bersih) return res.status(400).json({ error: 'Nama tema tidak boleh kosong.' })
    t.nama = bersih
  }
  if (urutan !== undefined) {
    const n = Number(urutan)
    if (!Number.isFinite(n) || n < 0 || n > 9999) {
      return res.status(400).json({ error: 'Urutan harus angka antara 0 dan 9999.' })
    }
    t.urutan = Math.trunc(n)
  }
  if (diarsipkan !== undefined) t.diarsipkan = Boolean(diarsipkan)
  save()
  res.json(t)
})

app.post('/api/media', requireAuth, (req, res) => {
  const nama = take(req.body?.nama, LIMITS.nama)
  if (nama === null) return res.status(400).json({ error: `Nama media maksimal ${LIMITS.nama} karakter.` })
  if (!nama) return res.status(400).json({ error: 'Nama media wajib diisi.' })
  const pic = take(req.body?.pic, LIMITS.pic)
  const telepon = take(req.body?.telepon, LIMITS.telepon)
  const catatan = take(req.body?.catatan, LIMITS.catatan)
  if (pic === null) return res.status(400).json({ error: `Nama PIC maksimal ${LIMITS.pic} karakter.` })
  if (telepon === null) return res.status(400).json({ error: `Telepon maksimal ${LIMITS.telepon} karakter.` })
  if (catatan === null) return res.status(400).json({ error: `Catatan maksimal ${LIMITS.catatan} karakter.` })

  const d = load()
  if (d.media.some((m) => m.nama.toLowerCase() === nama.toLowerCase())) {
    return res.status(409).json({ error: 'Media dengan nama itu sudah ada. Gunakan entri yang sama agar rekap tidak terpecah.' })
  }
  const media = { id: uid('media'), nama, pic, telepon, catatan, diarsipkan: false }
  d.media.push(media)
  save()
  res.status(201).json(media)
})

app.put('/api/media/:id', requireAuth, (req, res) => {
  const d = load()
  const m = d.media.find((x) => x.id === req.params.id)
  if (!m) return res.status(404).json({ error: 'Media tidak ditemukan.' })
  const { nama, pic, telepon, catatan, diarsipkan } = req.body ?? {}
  if (nama !== undefined) {
    const bersih = take(nama, LIMITS.nama)
    if (bersih === null) return res.status(400).json({ error: `Nama media maksimal ${LIMITS.nama} karakter.` })
    if (!bersih) return res.status(400).json({ error: 'Nama media tidak boleh kosong.' })
    if (d.media.some((x) => x.id !== m.id && x.nama.toLowerCase() === bersih.toLowerCase())) {
      return res.status(409).json({ error: 'Nama media ini sudah ada di daftar. Gunakan nama yang membedakan.' })
    }
    m.nama = bersih
  }
  if (pic !== undefined) {
    const v = take(pic, LIMITS.pic)
    if (v === null) return res.status(400).json({ error: `Nama PIC maksimal ${LIMITS.pic} karakter.` })
    m.pic = v
  }
  if (telepon !== undefined) {
    const v = take(telepon, LIMITS.telepon)
    if (v === null) return res.status(400).json({ error: `Telepon maksimal ${LIMITS.telepon} karakter.` })
    m.telepon = v
  }
  if (catatan !== undefined) {
    const v = take(catatan, LIMITS.catatan)
    if (v === null) return res.status(400).json({ error: `Catatan maksimal ${LIMITS.catatan} karakter.` })
    m.catatan = v
  }
  if (diarsipkan !== undefined) m.diarsipkan = Boolean(diarsipkan)
  save()
  res.json(m)
})

app.post('/api/jenis-slot', requireAuth, (req, res) => {
  const nama = take(req.body?.nama, LIMITS.nama)
  if (nama === null) return res.status(400).json({ error: `Nama jenis slot maksimal ${LIMITS.nama} karakter.` })
  if (!nama) return res.status(400).json({ error: 'Nama jenis slot wajib diisi.' })
  const d = load()
  if (d.jenisSlot.some((j) => j.nama.toLowerCase() === nama.toLowerCase())) {
    return res.status(409).json({ error: 'Jenis slot itu sudah ada.' })
  }
  const j = { id: uid('js'), nama }
  d.jenisSlot.push(j)
  save()
  res.status(201).json(j)
})

/* Renaming keeps the id, so every item slot that already points at this jenis
   follows the new spelling. A stuck typo would otherwise live in the recap. */
app.put('/api/jenis-slot/:id', requireAuth, (req, res) => {
  const nama = take(req.body?.nama, LIMITS.nama)
  if (nama === null) return res.status(400).json({ error: `Nama jenis slot maksimal ${LIMITS.nama} karakter.` })
  if (!nama) return res.status(400).json({ error: 'Nama jenis slot wajib diisi.' })
  const d = load()
  const j = d.jenisSlot.find((x) => x.id === req.params.id)
  if (!j) return res.status(404).json({ error: 'Jenis slot tidak ditemukan.' })
  const bentrok = d.jenisSlot.some((x) => x.id !== j.id && x.nama.toLowerCase() === nama.toLowerCase())
  if (bentrok) return res.status(409).json({ error: 'Jenis slot itu sudah ada.' })
  j.nama = nama
  save()
  res.json(j)
})

// ---------- kontrak ----------

app.post('/api/kontrak', requireAuth, (req, res) => {
  const { temaId, mediaId, items } = req.body ?? {}
  const d = load()
  const tema = d.tema.find((t) => t.id === temaId)
  const media = d.media.find((m) => m.id === mediaId)
  if (!tema) return res.status(400).json({ error: 'Tema tidak ditemukan.' })
  if (!media) return res.status(400).json({ error: 'Media tidak ditemukan.' })

  const mulai = takeDate(req.body?.tglMulai, { required: true })
  const akhir = takeDate(req.body?.tglBerakhir, { required: true })
  if (!mulai || !akhir) return res.status(400).json({ error: 'Tanggal mulai dan berakhir wajib diisi, dengan format YYYY-MM-DD.' })
  if (akhir < mulai) return res.status(400).json({ error: 'Tanggal berakhir tidak boleh sebelum tanggal mulai.' })

  const nomor = take(req.body?.nomor, LIMITS.nomor)
  const catatan = take(req.body?.catatan, LIMITS.catatan)
  if (nomor === null) return res.status(400).json({ error: `Nomor kontrak maksimal ${LIMITS.nomor} karakter.` })
  if (catatan === null) return res.status(400).json({ error: `Catatan maksimal ${LIMITS.catatan} karakter.` })

  const dup = d.kontrak.find((k) => !k.diarsipkan && k.temaId === temaId && k.mediaId === mediaId)
  if (dup) {
    return res.status(409).json({
      error: `${media.nama} sudah punya kontrak di tema "${tema.nama}". Satu media hanya boleh satu kontrak per tema.`,
    })
  }
  if (!Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ error: 'Tambahkan minimal satu item slot.' })
  }
  if (items.length > 60) return res.status(400).json({ error: 'Satu kontrak maksimal 60 item slot.' })

  /* Validate every item before writing anything, so a bad third row does not
     leave a half-built contract in the store. */
  const bersih = []
  for (const it of items) {
    const deskripsi = take(it?.deskripsi, LIMITS.deskripsi)
    const kuota = Number(it?.kuota)
    if (deskripsi === null) return res.status(400).json({ error: `Deskripsi item maksimal ${LIMITS.deskripsi} karakter.` })
    if (!deskripsi) return res.status(400).json({ error: 'Setiap item slot butuh deskripsi.' })
    if (!Number.isFinite(kuota) || kuota <= 0 || kuota > 100000) {
      return res.status(400).json({ error: 'Kuota item slot harus angka antara 1 dan 100000.' })
    }
    const jenisSlotId = it?.jenisSlotId && d.jenisSlot.some((j) => j.id === it.jenisSlotId) ? it.jenisSlotId : null
    bersih.push({ jenisSlotId, deskripsi, kuota: Math.trunc(kuota) })
  }

  const kontrak = {
    id: uid('ktr'), temaId, mediaId, nomor, tglMulai: mulai, tglBerakhir: akhir,
    nilai: nilaiAngka(req.body?.nilai),
    catatan, diarsipkan: false,
  }
  d.kontrak.push(kontrak)
  bersih.forEach((it, idx) => {
    d.itemSlot.push({
      id: uid('itm'), kontrakId: kontrak.id, jenisSlotId: it.jenisSlotId,
      deskripsi: it.deskripsi, kuotaAwal: it.kuota, urutan: idx + 1,
    })
  })
  recordKontrak({
    kontrak,
    temaNama: tema.nama,
    mediaNama: media.nama,
    aksi: 'dibuat',
    /* The item list is part of what was created, so the trail shows the shape
       of the contract rather than only its header. */
    perubahan: bersih.map((it) => ({
      field: 'item',
      dari: null,
      ke: `${it.deskripsi} (kuota ${it.kuota})`,
    })),
    oleh: req.user.nama,
  })
  save()
  res.status(201).json(kontrak)
})

app.put('/api/kontrak/:id', requireAuth, (req, res) => {
  const d = load()
  const k = d.kontrak.find((x) => x.id === req.params.id)
  if (!k) return res.status(404).json({ error: 'Kontrak tidak ditemukan.' })
  const { nomor, tglMulai, tglBerakhir, nilai, catatan, diarsipkan } = req.body ?? {}

  const mulai = tglMulai === undefined ? undefined : takeDate(tglMulai, { required: true })
  const akhir = tglBerakhir === undefined ? undefined : takeDate(tglBerakhir, { required: true })
  if (mulai === null) return res.status(400).json({ error: 'Tanggal mulai harus berformat YYYY-MM-DD.' })
  if (akhir === null) return res.status(400).json({ error: 'Tanggal berakhir harus berformat YYYY-MM-DD.' })

  const nextMulai = mulai ?? k.tglMulai
  const nextAkhir = akhir ?? k.tglBerakhir
  if (nextMulai && nextAkhir && nextAkhir < nextMulai) {
    return res.status(400).json({ error: 'Tanggal berakhir tidak boleh sebelum tanggal mulai.' })
  }

  /* Validate every supplied field before touching the record. The old code
     wrote the dates first and validated nomor afterwards, so a rejected request
     could still leave a half-applied edit in memory. */
  let nextNomor
  if (nomor !== undefined) {
    nextNomor = take(nomor, LIMITS.nomor)
    if (nextNomor === null) return res.status(400).json({ error: `Nomor kontrak maksimal ${LIMITS.nomor} karakter.` })
  }
  let nextCatatan
  if (catatan !== undefined) {
    nextCatatan = take(catatan, LIMITS.catatan)
    if (nextCatatan === null) return res.status(400).json({ error: `Catatan maksimal ${LIMITS.catatan} karakter.` })
  }
  const nextNilai = nilai === undefined ? undefined : nilaiAngka(nilai)
  const nextArsip = diarsipkan === undefined ? undefined : Boolean(diarsipkan)

  const before = {
    nomor: k.nomor ?? '',
    tglMulai: k.tglMulai ?? '',
    tglBerakhir: k.tglBerakhir ?? '',
    nilai: k.nilai ?? null,
    catatan: k.catatan ?? '',
    diarsipkan: Boolean(k.diarsipkan),
  }

  if (mulai) k.tglMulai = mulai
  if (akhir) k.tglBerakhir = akhir
  if (nextNomor !== undefined) k.nomor = nextNomor
  if (nextNilai !== undefined) k.nilai = nextNilai
  if (nextCatatan !== undefined) k.catatan = nextCatatan
  if (nextArsip !== undefined) k.diarsipkan = nextArsip

  const perubahan = diffKontrak(before, k)
  /* Only write a row when something really moved: the UI sends the whole form,
     so an untouched save must not litter the trail. */
  if (perubahan.length > 0) {
    const theme = d.tema.find((t) => t.id === k.temaId)
    const media = d.media.find((m) => m.id === k.mediaId)
    const hanyaArsip = perubahan.length === 1 && perubahan[0].field === 'diarsipkan'
    recordKontrak({
      kontrak: k,
      temaNama: theme?.nama ?? '',
      mediaNama: media?.nama ?? '',
      aksi: hanyaArsip ? (k.diarsipkan ? 'diarsipkan' : 'dipulihkan') : 'diubah',
      perubahan,
      oleh: req.user.nama,
    })
  }
  save()
  res.json(k)
})

app.delete('/api/kontrak/:id', requireAuth, (req, res) => {
  const d = load()
  const k = d.kontrak.find((x) => x.id === req.params.id)
  if (!k) return res.status(404).json({ error: 'Kontrak tidak ditemukan.' })
  const items = d.itemSlot.filter((i) => i.kontrakId === k.id)
  const ids = new Set(items.map((i) => i.id))
  const hasHistory = d.mutasi.some((m) => ids.has(m.itemSlotId))
  if (hasHistory) {
    return res.status(409).json({
      error: 'Kontrak ini sudah punya riwayat pemakaian, jadi tidak bisa dihapus. Arsipkan saja agar hilang dari daftar aktif.',
    })
  }
  /* Snapshot taken while the contract still exists: the file on disk is the only
     thing a backup can copy, so this has to happen before save(). */
  cadangkan('hapus-kontrak')
  d.kontrak = d.kontrak.filter((x) => x.id !== k.id)
  d.itemSlot = d.itemSlot.filter((i) => i.kontrakId !== k.id)
  /* Recorded before the removal, and the row keeps the tema and media names, so
     the trail still explains which contract disappeared. */
  const tema = d.tema.find((t) => t.id === k.temaId)
  const media = d.media.find((m) => m.id === k.mediaId)
  recordKontrak({
    kontrak: k,
    temaNama: tema?.nama ?? '',
    mediaNama: media?.nama ?? '',
    aksi: 'dihapus',
    perubahan: [],
    oleh: req.user.nama,
  })
  save()
  res.json({ ok: true })
})

app.post('/api/kontrak/:id/item', requireAuth, (req, res) => {
  const d = load()
  const k = d.kontrak.find((x) => x.id === req.params.id)
  if (!k) return res.status(404).json({ error: 'Kontrak tidak ditemukan.' })
  const deskripsi = take(req.body?.deskripsi, LIMITS.deskripsi)
  const kuota = Number(req.body?.kuota)
  if (deskripsi === null) return res.status(400).json({ error: `Deskripsi item maksimal ${LIMITS.deskripsi} karakter.` })
  if (!deskripsi) return res.status(400).json({ error: 'Deskripsi item slot wajib diisi.' })
  if (!Number.isFinite(kuota) || kuota <= 0 || kuota > 100000) {
    return res.status(400).json({ error: 'Kuota harus angka antara 1 dan 100000.' })
  }
  const jenisSlotId = req.body?.jenisSlotId && d.jenisSlot.some((j) => j.id === req.body.jenisSlotId)
    ? req.body.jenisSlotId
    : null
  const urutan = d.itemSlot.filter((i) => i.kontrakId === k.id).reduce((m, i) => Math.max(m, i.urutan), 0) + 1
  const item = { id: uid('itm'), kontrakId: k.id, jenisSlotId, deskripsi, kuotaAwal: Math.trunc(kuota), urutan }
  d.itemSlot.push(item)
  const tema = d.tema.find((t) => t.id === k.temaId)
  const media = d.media.find((m) => m.id === k.mediaId)
  recordKontrak({
    kontrak: k,
    temaNama: tema?.nama ?? '',
    mediaNama: media?.nama ?? '',
    aksi: 'item-ditambah',
    perubahan: [{ field: 'item', dari: null, ke: `${deskripsi} (kuota ${Math.trunc(kuota)})` }],
    oleh: req.user.nama,
  })
  save()
  res.status(201).json(item)
})

app.delete('/api/item/:id', requireAuth, (req, res) => {
  const d = load()
  const item = d.itemSlot.find((x) => x.id === req.params.id)
  if (!item) return res.status(404).json({ error: 'Item slot tidak ditemukan.' })
  const used = d.mutasi.some((m) => m.itemSlotId === item.id)
  if (used) {
    return res.status(409).json({ error: 'Item ini sudah punya riwayat pemakaian, jadi tidak bisa dihapus.' })
  }
  /* Snapshot before the write: the file on disk still holds the item, which is
     what makes the snapshot worth restoring. */
  cadangkan('hapus-item')
  d.itemSlot = d.itemSlot.filter((x) => x.id !== item.id)
  const induk = d.kontrak.find((k) => k.id === item.kontrakId)
  if (induk) {
    const tema = d.tema.find((t) => t.id === induk.temaId)
    const media = d.media.find((m) => m.id === induk.mediaId)
    recordKontrak({
      kontrak: induk,
      temaNama: tema?.nama ?? '',
      mediaNama: media?.nama ?? '',
      aksi: 'item-dihapus',
      perubahan: [{ field: 'item', dari: `${item.deskripsi} (kuota ${item.kuotaAwal})`, ke: null }],
      oleh: req.user.nama,
    })
  }
  save()
  res.json({ ok: true })
})

/* Read-only trail for one contract. There is no matching delete route on
   purpose: an audit row that can be removed proves nothing.
   Slot usage lives in `mutasi`, not in the audit collection, so it is joined in
   here. Without that, a link submitted with a usage note would be stored but
   never visible anywhere in the register. */
app.get('/api/kontrak/:id/log', requireAuth, (req, res) => {
  const d = load()
  const k = d.kontrak.find((x) => x.id === req.params.id)
  if (!k) return res.status(404).json({ error: 'Kontrak tidak ditemukan.' })

  const itemIds = new Set(d.itemSlot.filter((i) => i.kontrakId === k.id).map((i) => i.id))
  const deskripsi = new Map(d.itemSlot.map((i) => [i.id, i.deskripsi]))
  const slot = d.mutasi
    .filter((m) => itemIds.has(m.itemSlotId))
    .map((m) => ({ ...m, itemDeskripsi: deskripsi.get(m.itemSlotId) ?? '' }))
    .sort((a, b) => (a.pada === b.pada ? 0 : a.pada < b.pada ? 1 : -1))

  res.json({ kontrak: k, log: kontrakLogFor(k.id), slot })
})

// ---------- mutasi ----------

app.post('/api/mutasi', requireAuth, (req, res) => {
  const { itemSlotId, tipe } = req.body ?? {}
  const d = load()
  const item = d.itemSlot.find((i) => i.id === itemSlotId)
  if (!item) return res.status(404).json({ error: 'Item slot tidak ditemukan.' })
  if (!['pakai', 'kembali', 'kuota'].includes(tipe)) return res.status(400).json({ error: 'Jenis mutasi tidak dikenal.' })

  const n = Number(req.body?.jumlah)
  if (!Number.isFinite(n) || n === 0) return res.status(400).json({ error: 'Jumlah harus angka dan tidak nol.' })
  if (!Number.isInteger(n)) return res.status(400).json({ error: 'Jumlah harus bilangan bulat.' })
  if (tipe !== 'kuota' && (n < 1 || n > 10000)) {
    return res.status(400).json({ error: 'Jumlah slot harus antara 1 dan 10000.' })
  }
  if (tipe === 'kuota' && (n > 500 || n < -500)) {
    return res.status(400).json({ error: 'Perubahan kuota di luar batas wajar. Periksa kembali angkanya.' })
  }

  const judul = take(req.body?.judul, LIMITS.judul)
  const alasan = take(req.body?.alasan, LIMITS.alasan)
  const link = takeUrl(req.body?.link)
  /* The image is uploaded first and only its generated name travels here. The
     file must exist, otherwise a typo would leave a record pointing at nothing. */
  const bukti = take(req.body?.bukti, 120)
  if (judul === null) return res.status(400).json({ error: `Judul konten maksimal ${LIMITS.judul} karakter.` })
  if (alasan === null) return res.status(400).json({ error: `Alasan maksimal ${LIMITS.alasan} karakter.` })
  if (link === null) return res.status(400).json({ error: 'Link bukti tayang harus alamat http atau https yang sah.' })
  if (bukti === null) return res.status(400).json({ error: 'Nama berkas bukti tidak sah.' })
  if (bukti && !adaBukti(bukti)) {
    return res.status(400).json({ error: 'Gambar bukti tidak ditemukan. Unggah ulang sebelum menyimpan.' })
  }
  if (tipe === 'kuota' && !alasan) {
    return res.status(400).json({ error: 'Ubah kuota wajib disertai alasan, misalnya nomor adendum.' })
  }
  if (tipe === 'pakai' && !judul) {
    return res.status(400).json({ error: 'Pemakaian slot wajib menyebutkan judul konten.' })
  }

  const tgl = req.body?.tanggal === undefined || req.body?.tanggal === ''
    ? todayISO()
    : takeDate(req.body.tanggal, { required: true })
  if (!tgl) return res.status(400).json({ error: 'Tanggal mutasi harus berformat YYYY-MM-DD.' })

  const before = itemState(item, d.mutasi)

  /* A return has to reverse a real usage. Allowing it at zero would push
     "terpakai" below zero, which the register can display but nobody can
     explain: a slot that was given back before it was ever used. */
  if (tipe === 'kembali' && before.terpakai < 1) {
    return res.status(409).json({
      error: 'Belum ada slot terpakai pada item ini, jadi tidak ada yang bisa dikembalikan.',
    })
  }
  if (tipe === 'kembali' && n > before.terpakai) {
    return res.status(409).json({
      error: `Hanya ${before.terpakai} slot yang tercatat terpakai. Kembalikan paling banyak sebanyak itu.`,
    })
  }

  const mut = {
    id: uid('mut'), itemSlotId, tipe, jumlah: tipe === 'kuota' ? n : Math.abs(n), tanggal: tgl,
    judul, link, bukti, alasan,
    oleh: req.user.nama, pada: new Date().toISOString(),
  }
  d.mutasi.push(mut)
  save()
  const after = itemState(item, d.mutasi)
  res.status(201).json({ mutasi: mut, before, after })
})

app.patch('/api/mutasi/:id/bukti', requireAuth, (req, res) => {
  const link = takeUrl(req.body?.link)
  const bukti = take(req.body?.bukti, 120)
  if (link === null) return res.status(400).json({ error: 'Link bukti tayang harus alamat http atau https yang sah.' })
  if (bukti === null) return res.status(400).json({ error: 'Nama berkas bukti tidak sah.' })
  if (!link && !bukti) return res.status(400).json({ error: 'Tambahkan tautan atau gambar bukti tayang.' })
  if (bukti && !adaBukti(bukti)) {
    return res.status(400).json({ error: 'Gambar bukti tidak ditemukan. Unggah ulang sebelum menyimpan.' })
  }

  const result = attachEvidence(load(), {
    mutationId: req.params.id,
    link,
    bukti,
    oleh: req.user.nama,
    pada: new Date().toISOString(),
  })
  if (result.error === 'not-found') return res.status(404).json({ error: 'Catatan pemakaian tidak ditemukan.' })
  if (result.error === 'not-usage') return res.status(409).json({ error: 'Bukti hanya dapat dilengkapi pada catatan pemakaian slot.' })
  save()
  res.json({ mutasi: result.mutation })
})

app.delete('/api/mutasi/:id', requireAuth, (req, res) => {
  const d = load()
  const mut = d.mutasi.find((m) => m.id === req.params.id)
  if (!mut) return res.status(404).json({ error: 'Catatan mutasi tidak ditemukan.' })
  cadangkan('hapus-mutasi')
  d.mutasi = d.mutasi.filter((m) => m.id !== mut.id)
  save()
  /* The evidence image belongs to this record alone, so it goes with it. Leaving
     the file behind would keep a screenshot nobody can find any more. */
  if (mut.bukti) hapusBukti(mut.bukti)
  res.json({ ok: true })
})

app.get('/api/item/:id/riwayat', requireAuth, (req, res) => {
  const d = load()
  const item = d.itemSlot.find((i) => i.id === req.params.id)
  if (!item) return res.status(404).json({ error: 'Item slot tidak ditemukan.' })
  const rows = d.mutasi
    .filter((m) => m.itemSlotId === item.id)
    .sort((a, b) => (a.tanggal === b.tanggal ? (a.pada < b.pada ? 1 : -1) : a.tanggal < b.tanggal ? 1 : -1))
  res.json({ item, riwayat: rows, state: itemState(item, d.mutasi) })
})

// ---------- bukti tayang ----------

/* A screenshot beats a link for audit: an Instagram post can be deleted or made
   private, and a dead URL proves nothing a year later. */
app.post('/api/bukti', requireAuth, (req, res) => {
  try {
    /* express.raw only parses the three declared image types, so anything else
       arrives as an empty body. Naming the real problem beats "kosong". */
    if (!Buffer.isBuffer(req.body) || req.body.length === 0) {
      return res.status(415).json({
        error: 'Hanya gambar PNG, JPG, atau WebP yang bisa dijadikan bukti tayang.',
      })
    }
    const hasil = simpanBukti(req.body)
    res.status(201).json({ ...hasil, url: `/api/bukti/${hasil.nama}` })
  } catch (err) {
    res.status(err.status ?? 500).json({
      error: err.status ? err.message : 'Gambar bukti gagal disimpan. Coba lagi.',
    })
  }
})

/* Served back through the API rather than a static folder so the image stays
   behind the same login as the register. */
app.get('/api/bukti/:nama', requireAuth, (req, res) => {
  const berkas = bacaBukti(req.params.nama)
  if (!berkas) return res.status(404).json({ error: 'Gambar bukti tidak ditemukan.' })
  res.setHeader('Content-Type', berkas.mime)
  res.setHeader('Cache-Control', 'private, max-age=86400')
  res.setHeader('X-Content-Type-Options', 'nosniff')
  res.send(berkas.bytes)
})

app.delete('/api/bukti/:nama', requireAuth, (req, res) => {
  if (!adaBukti(req.params.nama)) {
    return res.status(404).json({ error: 'Gambar bukti tidak ditemukan.' })
  }
  hapusBukti(req.params.nama)
  res.json({ ok: true })
})

// ---------- admin ----------

/* A01: reset wipes every contract in the register, so it asks for the word that
   names the action. A stray click cannot destroy the dataset. */
const RESET_PHRASE = 'RESET'

app.post('/api/admin/reset', requireAuth, (req, res) => {
  if (String(req.body?.konfirmasi ?? '').trim().toUpperCase() !== RESET_PHRASE) {
    return res.status(400).json({
      error: `Ketik ${RESET_PHRASE} pada kolom konfirmasi. Tindakan ini menghapus seluruh kontrak dan mengembalikan data contoh.`,
    })
  }
  reset()
  ensureUsers()
  seedDemo()
  /* A reset strands every evidence image at once, so the folder is swept here
     rather than waiting for the hourly grace period on the next boot. */
  sapuBukti(new Set())
  res.json({ ok: true })
})

// ---------- cadangan ----------

/* Restoring is as destructive as resetting: it replaces every contract on disk.
   Same rule, its own word, so a stray click cannot do it. */
const RESTORE_PHRASE = 'PULIHKAN'

app.get('/api/admin/backup', requireAuth, (_req, res) => {
  res.json({ daftar: daftar(), folder: BACKUP_DIR })
})

app.post('/api/admin/backup', requireAuth, (_req, res) => {
  const snap = buatSnapshot('manual')
  if (!snap) {
    return res.status(409).json({
      error: 'Belum ada data yang bisa dicadangkan. Tambahkan kontrak lebih dulu, lalu coba lagi.',
    })
  }
  res.status(201).json(snap)
})

app.post('/api/admin/restore', requireAuth, (req, res) => {
  if (String(req.body?.konfirmasi ?? '').trim().toUpperCase() !== RESTORE_PHRASE) {
    return res.status(400).json({
      error: `Ketik ${RESTORE_PHRASE} pada kolom konfirmasi. Tindakan ini menimpa seluruh data yang sekarang dengan isi berkas cadangan.`,
    })
  }
  try {
    const hasil = pulihkan(String(req.body?.nama ?? ''))
    /* The restored file carries the sessions of the moment it was taken, so the
       in-memory store has to be dropped and every admin has to sign in again. */
    lupakan()
    ensureUsers()
    res.json({ ok: true, ...hasil })
  } catch (err) {
    const status = err.status ?? 500
    res.status(status).json({
      error: err.status ? err.message : 'Cadangan gagal dipulihkan. Berkasnya mungkin sedang dipakai proses lain.',
    })
  }
})

app.get('/api/health', (_req, res) => res.json({ ok: true, today: todayISO() }))

/* A05: an unknown API path answers JSON, not the HTML 404 the SPA fallback would
   otherwise give, so a client never tries to parse a page as data. Registered
   last so it only catches paths nothing above claimed. */
app.use('/api', (_req, res) => res.status(404).json({ error: 'Endpoint tidak ditemukan.' }))

ensureUsers()
const d0 = load()
if (!d0.tema.length) seedDemo()

/* One snapshot per calendar day even when nobody edits anything, so an idle
   install never ends up with a single copy of its data. */
try {
  const snap = snapshotHarian()
  if (snap) console.log(`cadangan harian dibuat: ${snap.nama}`)
} catch (err) {
  console.error('cadangan harian gagal:', err.message)
}

/* Images left behind by a deleted record or an interrupted upload are cleared
   once per boot, so the folder cannot grow without bound. */
try {
  const dibuang = sapuBukti(new Set(d0.mutasi.map((m) => m.bukti).filter(Boolean)))
  if (dibuang) console.log(`gambar bukti yatim dibersihkan: ${dibuang}`)
} catch (err) {
  console.error('sapu gambar bukti gagal:', err.message)
}

app.listen(PORT, '127.0.0.1', () => {
  console.log(`API siap di http://127.0.0.1:${PORT}`)
  console.log(`Masuk dengan fyuzka@gmail.com / ${DEMO_PASSWORD}`)
})
