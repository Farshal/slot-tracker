import { load, save, uid } from './db.js'

function shift(days) {
  const d = new Date()
  d.setDate(d.getDate() + days)
  const off = d.getTimezoneOffset()
  return new Date(d.getTime() - off * 60000).toISOString().slice(0, 10)
}

const JENIS = ['Artikel', 'Carousel', 'Feed', 'Infografik', 'Reels Produksi', 'Reels RTP', 'TikTok', 'Editorial']

export function seedDemo() {
  const d = load()

  d.tema = [
    { id: 'tema-kerjasama', nama: 'Anggaran RO Kerjasama Media', urutan: 1, diarsipkan: false },
    { id: 'tema-capaian', nama: 'Capaian 2 Tahun', urutan: 2, diarsipkan: false },
    { id: 'tema-perlinsos', nama: 'Anggaran RO Digitalisasi Perlindungan Sosial', urutan: 3, diarsipkan: false },
  ]

  const m = (id, nama, pic, telepon, catatan = '') => ({ id, nama, pic, telepon, catatan, diarsipkan: false })
  d.media = [
    m('media-katadata', 'Katadata', 'Rani Puspita', '0812-1100-2201'),
    m('media-kompas', 'Kompas.com', 'Bagas Nugroho', '0812-1100-2202'),
    m('media-idx', 'IDX Channel', 'Sinta Maharani', '0812-1100-2203'),
    m('media-tirto', 'Tirto.id', 'Adi Prakoso', '0812-1100-2204'),
    m('media-cnn', 'CNN Indonesia', 'Maya Lestari', '0812-1100-2205'),
    m('media-detik', 'Detik.com', 'Fajar Ramadhan', '0812-1100-2206'),
    m('media-medindo', 'Media Indonesia', 'Nurul Hidayah', '0812-1100-2207'),
    m('media-jawapos', 'Jawa Pos', 'Hendra Wijaya', '0812-1100-2208'),
    m('media-idn', 'IDN Times', 'Clara Wijaya', '0812-1100-2209'),
    m('media-suara', 'Suara Surabaya', 'Eko Prasetyo', '0812-1100-2210'),
    m('media-solopos', 'Solopos', 'Dian Kusuma', '0812-1100-2211'),
  ]

  d.jenisSlot = JENIS.map((nama) => ({ id: `js-${nama.toLowerCase().replace(/[^a-z]/g, '')}`, nama }))

  d.kontrak = []
  d.itemSlot = []
  d.mutasi = []
  /* A reseed replaces the whole dataset, so an old trail would describe
     contracts that no longer exist. */
  d.logKontrak = []

  let n = 0
  const addContract = ({ temaId, mediaId, nomor, mulai, akhir, nilai, items }) => {
    n += 1
    const id = `ktr-${String(n).padStart(3, '0')}`
    d.kontrak.push({
      id, temaId, mediaId, nomor: nomor ?? '', tglMulai: mulai, tglBerakhir: akhir,
      nilai: nilai ?? null, catatan: '', diarsipkan: false,
    })
    items.forEach((it, idx) => {
      const itemId = `itm-${String(d.itemSlot.length + 1).padStart(3, '0')}`
      d.itemSlot.push({
        id: itemId, kontrakId: id, jenisSlotId: it.jenis ? `js-${it.jenis.toLowerCase().replace(/[^a-z]/g, '')}` : null,
        deskripsi: it.deskripsi, kuotaAwal: it.kuota, urutan: idx + 1,
      })
      ;(it.pakai ?? []).forEach((p) => {
        d.mutasi.push({
          id: uid('mut'), itemSlotId: itemId, tipe: 'pakai', jumlah: p.jumlah, tanggal: p.tanggal,
          judul: p.judul ?? '', link: p.link ?? '', alasan: '', oleh: 'Data contoh', pada: `${p.tanggal}T09:00:00`,
        })
      })
      ;(it.kembali ?? []).forEach((p) => {
        d.mutasi.push({
          id: uid('mut'), itemSlotId: itemId, tipe: 'kembali', jumlah: p.jumlah, tanggal: p.tanggal,
          judul: p.judul ?? '', link: '', alasan: p.alasan ?? 'Konten batal tayang', oleh: 'Data contoh', pada: `${p.tanggal}T09:00:00`,
        })
      })
      ;(it.ubahKuota ?? []).forEach((p) => {
        d.mutasi.push({
          id: uid('mut'), itemSlotId: itemId, tipe: 'kuota', jumlah: p.jumlah, tanggal: p.tanggal,
          judul: '', link: '', alasan: p.alasan ?? 'Adendum kontrak', oleh: 'Data contoh', pada: `${p.tanggal}T09:00:00`,
        })
      })
    })
  }

  // --- Tema 1: Kerjasama Media
  addContract({
    temaId: 'tema-kerjasama', mediaId: 'media-katadata', nomor: 'RO-KM/001/2026',
    mulai: shift(-45), akhir: shift(72), nilai: 150000000,
    items: [
      { jenis: 'Artikel', deskripsi: 'Artikel', kuota: 8, pakai: [{ jumlah: 3, tanggal: shift(-30) }, { jumlah: 2, tanggal: shift(-12) }] },
      { jenis: 'Carousel', deskripsi: 'Carousel', kuota: 4, pakai: [{ jumlah: 3, tanggal: shift(-8) }] },
    ],
  })
  addContract({
    temaId: 'tema-kerjasama', mediaId: 'media-kompas', nomor: 'RO-KM/002/2026',
    mulai: shift(-40), akhir: shift(4), nilai: 120000000,
    items: [
      { jenis: 'Artikel', deskripsi: 'Artikel', kuota: 10, pakai: [{ jumlah: 8, tanggal: shift(-20) }] },
      { jenis: 'Feed', deskripsi: 'post', kuota: 10, pakai: [{ jumlah: 3, tanggal: shift(-6) }] },
    ],
  })
  addContract({
    temaId: 'tema-kerjasama', mediaId: 'media-tirto', nomor: 'RO-KM/003/2026',
    mulai: shift(-20), akhir: shift(110),
    items: [
      { jenis: 'Artikel', deskripsi: 'Artikel', kuota: 6, pakai: [{ jumlah: 1, tanggal: shift(-4) }] },
      { jenis: 'Infografik', deskripsi: 'Infografik', kuota: 3 },
    ],
  })
  addContract({
    temaId: 'tema-kerjasama', mediaId: 'media-medindo', nomor: 'RO-KM/004/2026',
    mulai: shift(-90), akhir: shift(-5),
    items: [
      { jenis: 'Artikel', deskripsi: 'Artikel', kuota: 5, pakai: [{ jumlah: 5, tanggal: shift(-40) }] },
    ],
  })

  // --- Tema 2: Capaian 2 Tahun
  addContract({
    temaId: 'tema-capaian', mediaId: 'media-katadata', nomor: 'C2T/001/2026',
    mulai: shift(-30), akhir: shift(52),
    items: [
      { jenis: 'Infografik', deskripsi: 'Infografik', kuota: 5, pakai: [{ jumlah: 5, tanggal: shift(-14) }] },
      { jenis: 'Reels RTP', deskripsi: 'Reels RTP', kuota: 5, pakai: [{ jumlah: 2, tanggal: shift(-9) }] },
      { jenis: 'Reels Produksi', deskripsi: 'Reels Produksi', kuota: 5, pakai: [{ jumlah: 5, tanggal: shift(-16) }] },
    ],
  })
  addContract({
    temaId: 'tema-capaian', mediaId: 'media-idx', nomor: 'C2T/002/2026',
    mulai: shift(-25), akhir: shift(6),
    items: [
      { jenis: 'TikTok', deskripsi: 'Creative Content Video Tiktok, @idxchannel', kuota: 15, pakai: [{ jumlah: 9, tanggal: shift(-10) }] },
      { jenis: 'Editorial', deskripsi: 'Creative Editorial on Instagram Feed @idx_Channel', kuota: 4, pakai: [{ jumlah: 4, tanggal: shift(-5) }] },
    ],
  })
  addContract({
    temaId: 'tema-capaian', mediaId: 'media-cnn', nomor: 'C2T/003/2026',
    mulai: shift(-18), akhir: shift(68),
    items: [
      { jenis: 'Artikel', deskripsi: 'Artikel', kuota: 6, pakai: [{ jumlah: 7, tanggal: shift(-3) }] },
    ],
  })
  addContract({
    temaId: 'tema-capaian', mediaId: 'media-detik', nomor: 'C2T/004/2026',
    mulai: shift(-10), akhir: shift(3),
    items: [
      { jenis: 'Feed', deskripsi: 'Feed', kuota: 8 },
      { jenis: 'Carousel', deskripsi: 'Carousel', kuota: 4 },
    ],
  })

  // --- Tema 3: Perlinsos
  addContract({
    temaId: 'tema-perlinsos', mediaId: 'media-jawapos', nomor: 'PLS/001/2026',
    mulai: shift(-35), akhir: shift(41),
    items: [
      { jenis: 'Artikel', deskripsi: 'Artikel', kuota: 12, pakai: [{ jumlah: 4, tanggal: shift(-21) }] },
      { jenis: 'Infografik', deskripsi: 'Infografik', kuota: 2, pakai: [{ jumlah: 2, tanggal: shift(-7) }] },
    ],
  })
  addContract({
    temaId: 'tema-perlinsos', mediaId: 'media-idn', nomor: 'PLS/002/2026',
    mulai: shift(-28), akhir: shift(95),
    items: [
      { jenis: 'Carousel', deskripsi: 'Carousel', kuota: 6, pakai: [{ jumlah: 1, tanggal: shift(-11) }] },
      { jenis: 'TikTok', deskripsi: 'TikTok', kuota: 10 },
    ],
  })
  addContract({
    temaId: 'tema-perlinsos', mediaId: 'media-suara', nomor: 'PLS/003/2026',
    mulai: shift(-50), akhir: shift(80),
    items: [
      { jenis: 'Feed', deskripsi: 'Feed', kuota: 20, pakai: [{ jumlah: 5, tanggal: shift(-15) }] },
    ],
  })
  addContract({
    temaId: 'tema-perlinsos', mediaId: 'media-solopos', nomor: 'PLS/004/2026',
    mulai: shift(-12), akhir: shift(9),
    items: [
      { jenis: 'Artikel', deskripsi: 'Artikel', kuota: 8, pakai: [{ jumlah: 2, tanggal: shift(-2) }] },
      { jenis: 'Reels RTP', deskripsi: 'Reels RTP', kuota: 4, pakai: [{ jumlah: 1, tanggal: shift(-1) }] },
    ],
  })

  d.meta = { seeded: true, seededAt: new Date().toISOString() }
  save()
  return d
}