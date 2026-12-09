import { randomUUID } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

/* Evidence images live beside the store, not inside it. A screenshot is
   hundreds of kilobytes; putting that in db.json would make every save rewrite
   and re-parse it, and the whole store is read on every request. */
const __dirname = path.dirname(fileURLToPath(import.meta.url))
export const DATA_DIR = path.join(__dirname, '..', 'data')
export const BUKTI_DIR = path.join(DATA_DIR, 'bukti')

const MAX_BYTES = 5 * 1024 * 1024

/* Only these three formats are accepted. Anything else has no business being
   rendered inside the app. */
export const MIME_SAH = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
}

/* The name arrives from a URL path segment and is then joined onto a directory,
   so it is checked against a full pattern rather than a prefix. */
const NAMA_SAH = /^bukti-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(png|jpg|webp)$/

export function namaSah(nama) {
  return typeof nama === 'string' && NAMA_SAH.test(nama)
}

function pastikanFolder() {
  fs.mkdirSync(BUKTI_DIR, { recursive: true })
}

/* A file extension is not proof of content. The first bytes are checked so an
   HTML or script payload cannot be stored and later served as an image. */
export function tebakMime(buf) {
  if (!buf || buf.length < 12) return null
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return 'image/png'
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'image/jpeg'
  const riff = buf.toString('ascii', 0, 4) === 'RIFF'
  const webp = buf.toString('ascii', 8, 12) === 'WEBP'
  if (riff && webp) return 'image/webp'
  return null
}

/**
 * Writes an accepted image and returns its descriptor.
 * Throws an Error with `status` set so the route can answer honestly.
 */
export function simpanBukti(buf) {
  if (!Buffer.isBuffer(buf) || buf.length === 0) {
    const e = new Error('Berkas bukti kosong. Pilih gambar lalu unggah ulang.')
    e.status = 400
    throw e
  }
  if (buf.length > MAX_BYTES) {
    const e = new Error('Ukuran gambar melebihi 5 MB. Perkecil dulu, lalu unggah lagi.')
    e.status = 413
    throw e
  }
  const mime = tebakMime(buf)
  if (!mime) {
    const e = new Error('Hanya gambar PNG, JPG, atau WebP yang bisa dijadikan bukti tayang.')
    e.status = 415
    throw e
  }

  pastikanFolder()
  const nama = `bukti-${randomUUID()}.${MIME_SAH[mime]}`
  const tmp = path.join(BUKTI_DIR, `${nama}.tmp`)
  fs.writeFileSync(tmp, buf)
  fs.renameSync(tmp, path.join(BUKTI_DIR, nama))
  return { nama, mime, bytes: buf.length }
}

export function adaBukti(nama) {
  if (!namaSah(nama)) return false
  try {
    return fs.statSync(path.join(BUKTI_DIR, nama)).isFile()
  } catch {
    return false
  }
}

export function bacaBukti(nama) {
  if (!namaSah(nama)) return null
  try {
    const bytes = fs.readFileSync(path.join(BUKTI_DIR, nama))
    const mime = tebakMime(bytes)
    return mime ? { bytes, mime } : null
  } catch {
    return null
  }
}

export function hapusBukti(nama) {
  if (!namaSah(nama)) return false
  try {
    fs.unlinkSync(path.join(BUKTI_DIR, nama))
    return true
  } catch {
    return false
  }
}

/**
 * Removes files no mutation points at. Called on boot and after a reset, where
 * a wipe can strand every image at once. `rujukan` is the set of names still in
 * use; anything else older than an hour is deleted so an upload that is still
 * in flight is never eaten.
 */
export function sapuBukti(rujukan) {
  pastikanFolder()
  const dipakai = rujukan instanceof Set ? rujukan : new Set(rujukan ?? [])
  let dihapus = 0
  const batas = Date.now() - 3600_000
  for (const nama of fs.readdirSync(BUKTI_DIR)) {
    if (!NAMA_SAH.test(nama)) continue
    if (dipakai.has(nama)) continue
    const p = path.join(BUKTI_DIR, nama)
    try {
      if (fs.statSync(p).mtimeMs > batas) continue
      fs.unlinkSync(p)
      dihapus += 1
    } catch {
      /* A file held by another process is left for the next sweep. */
    }
  }
  return dihapus
}