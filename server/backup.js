/* Cadangan basis data.
   Setiap berkas cadangan adalah salinan utuh db.json, bukan ringkasan, supaya
   bisa diperiksa dan dipulihkan tanpa menyentuh basis data yang sedang jalan.
   Tidak ada impor dari db.js di sini dengan sengaja: db.js yang memanggil modul
   ini, bukan sebaliknya, agar tidak ada impor melingkar. */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
export const DATA_DIR = path.join(__dirname, '..', 'data')
export const DB_FILE = path.join(DATA_DIR, 'db.json')
export const BACKUP_DIR = path.join(DATA_DIR, 'backups')

/* Batas jumlah berkas per jenis. Cadangan sebelum tindakan merusak punya
   kuotanya sendiri supaya cadangan harian yang rutin tidak menghapusnya. */
const SIMPAN = { harian: 30, manual: 20, lain: 15 }

/* Hanya nama yang cocok pola ini yang boleh dibaca atau ditulis. Nama datang
   dari badan permintaan, dan nama itu ikut digabung ke sebuah path, jadi daftar
   putih ini yang menutup percobaan keluar dari folder cadangan. */
const NAMA_SAH = /^db-\d{8}-\d{6}-[a-z0-9-]+(?:\+[0-9a-f]{4})?\.json$/

function capWaktu(d = new Date()) {
  const p = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`
}

/* Jenis dibaca dari segmen terakhir nama berkas: db-20261209-083000-harian.json
   menjadi "harian". Alasan yang tidak dikenal masuk "lain" agar tetap terhitung
   saat pemangkasan, bukan lolos tanpa batas. */
function jenisDari(nama) {
  const inti = nama.replace(/\.json$/, '').split('+')[0]
  const alasan = inti.slice(inti.lastIndexOf('-') + 1)
  if (alasan === 'harian' || alasan === 'manual') return alasan
  return 'lain'
}

function pastikanFolder() {
  fs.mkdirSync(BACKUP_DIR, { recursive: true })
}

function bacaIsi(nama) {
  return fs.readFileSync(path.join(BACKUP_DIR, nama), 'utf8')
}

/* Jumlah baris per koleksi. Dipakai untuk memastikan berkas yang akan
   dipulihkan benar-benar berisi data, bukan JSON kosong yang tetap sah dibaca. */
export function ringkas(teks) {
  const d = JSON.parse(teks)
  if (!d || typeof d !== 'object' || Array.isArray(d)) {
    throw new Error('isi cadangan bukan objek basis data')
  }
  const n = (k) => (Array.isArray(d[k]) ? d[k].length : 0)
  return {
    users: n('users'),
    tema: n('tema'),
    media: n('media'),
    kontrak: n('kontrak'),
    itemSlot: n('itemSlot'),
    mutasi: n('mutasi'),
    logKontrak: n('logKontrak'),
  }
}

function pangkas() {
  const semua = daftar()
  for (const jenis of Object.keys(SIMPAN)) {
    const milikJenis = semua.filter((b) => b.jenis === jenis)
    for (const buang of milikJenis.slice(SIMPAN[jenis])) {
      try {
        fs.unlinkSync(path.join(BACKUP_DIR, buang.nama))
      } catch {
        /* Berkas yang sedang dipakai proses lain tidak boleh menggagalkan
           penyimpanan yang memicu pemangkasan ini. */
      }
    }
  }
}

/* newest first, dihitung ulang dari disk setiap kali dipanggil */
export function daftar() {
  if (!fs.existsSync(BACKUP_DIR)) return []
  const isi = fs.readdirSync(BACKUP_DIR).filter((n) => NAMA_SAH.test(n))
  return isi
    .sort((a, b) => (a < b ? 1 : -1))
    .map((nama) => {
      const st = fs.statSync(path.join(BACKUP_DIR, nama))
      let jumlah = null
      try {
        jumlah = ringkas(bacaIsi(nama))
      } catch {
        jumlah = null
      }
      return { nama, jenis: jenisDari(nama), bytes: st.size, pada: st.mtime.toISOString(), isi: jumlah }
    })
}

/* Mengembalikan null kalau tidak ada yang layak dicadangkan: berkas belum ada,
   isinya tidak bisa dibaca, atau belum ada satu pun akun di dalamnya. */
export function buatSnapshot(alasan = 'manual') {
  if (!fs.existsSync(DB_FILE)) return null

  let teks
  try {
    teks = fs.readFileSync(DB_FILE, 'utf8')
  } catch {
    return null
  }

  let jumlah
  try {
    jumlah = ringkas(teks)
  } catch {
    /* Menyalin berkas yang sudah rusak hanya akan membuat cadangan yang tidak
       bisa dipulihkan, jadi lebih baik tidak membuatnya sama sekali. */
    return null
  }
  if (!jumlah.users) return null

  pastikanFolder()
  let nama = `db-${capWaktu()}-${alasan}.json`
  if (fs.existsSync(path.join(BACKUP_DIR, nama))) {
    nama = `db-${capWaktu()}-${alasan}+${Math.random().toString(16).slice(2, 6)}.json`
  }

  fs.writeFileSync(path.join(BACKUP_DIR, nama), teks, 'utf8')
  pangkas()
  return { nama, isi: jumlah, bytes: Buffer.byteLength(teks) }
}

/* Paling banyak satu cadangan per tanggal. Dipanggil dari save(), jadi tanpa
   pemeriksaan ini setiap perubahan akan menghasilkan satu berkas. */
export function snapshotHarian() {
  const hariIni = `db-${capWaktu().slice(0, 8)}`
  const sudahAda = daftar().some((b) => b.jenis === 'harian' && b.nama.startsWith(hariIni))
  if (sudahAda) return null
  return buatSnapshot('harian')
}

/* Dipakai saat db.json sendiri tidak terbaca: cadangan terbaru yang masih sah
   adalah satu-satunya isi yang bisa dipercaya. */
export function bacaBackupTerbaruValid() {
  for (const b of daftar()) {
    if (!b.isi) continue
    if (!b.isi.users) continue
    try {
      return { nama: b.nama, teks: bacaIsi(b.nama) }
    } catch {
      /* lanjut ke berkas berikutnya */
    }
  }
  return null
}

export function tulisAtomik(teks) {
  fs.mkdirSync(DATA_DIR, { recursive: true })
  const tmp = path.join(DATA_DIR, 'db.json.tmp')
  fs.writeFileSync(tmp, teks, 'utf8')
  fs.renameSync(tmp, DB_FILE)
}

/* Memulihkan menimpa seluruh data, jadi keadaan sekarang dicadangkan lebih dulu
   agar pemulihan itu sendiri bisa dibatalkan. Sesi login dibuang: berkas lama
   membawa token yang tidak bisa dicabut lagi, dan memulihkannya berarti
   menghidupkan kembali sesi yang seharusnya sudah mati. */
export function pulihkan(nama) {
  if (!NAMA_SAH.test(nama)) {
    const err = new Error('Nama berkas cadangan tidak sah.')
    err.status = 400
    throw err
  }

  const jalur = path.join(BACKUP_DIR, nama)
  if (!fs.existsSync(jalur)) {
    const err = new Error('Berkas cadangan tidak ditemukan di folder data/backups.')
    err.status = 404
    throw err
  }

  const teks = fs.readFileSync(jalur, 'utf8')

  let isi
  try {
    isi = JSON.parse(teks)
  } catch (e) {
    const err = new Error(`Berkas cadangan rusak: ${e.message}`)
    err.status = 400
    throw err
  }

  const jumlah = ringkas(teks)
  if (!jumlah.users) {
    const err = new Error('Cadangan ini tidak berisi akun pengguna, jadi tidak bisa dipulihkan.')
    err.status = 400
    throw err
  }

  const sebelum = buatSnapshot('sebelum-pulihkan')
  isi.sessions = []
  tulisAtomik(JSON.stringify(isi, null, 2))

  return { nama, isi: jumlah, sebelum: sebelum?.nama ?? null, bytes: Buffer.byteLength(teks) }
}