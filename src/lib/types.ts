export type User = { id: string; nama: string; email: string }

export type Tema = { id: string; nama: string; urutan: number; diarsipkan: boolean }
export type Media = {
  id: string
  nama: string
  pic: string
  telepon: string
  catatan: string
  diarsipkan: boolean
}
export type JenisSlot = { id: string; nama: string }

export type ItemSlot = {
  id: string
  kontrakId: string
  jenisSlotId: string | null
  /** Resolved on the server so a chart legend can print the name, not the id. */
  jenisNama: string
  deskripsi: string
  kuotaAwal: number
  urutan: number
  kuota: number
  terpakai: number
  sisa: number
}

export type StatusKontrak = 'akan-datang' | 'aktif' | 'hampir-berakhir' | 'berakhir' | 'tanpa-tanggal'

export type Kontrak = {
  id: string
  temaId: string
  mediaId: string
  nomor: string
  tglMulai: string
  tglBerakhir: string
  nilai: number | null
  catatan: string
  diarsipkan: boolean
  mediaNama: string
  mediaPic: string
  mediaTelepon: string
  status: StatusKontrak
  sisaHari: number | null
  items: ItemSlot[]
  kuota: number
  terpakai: number
  sisa: number
}

export type TemaRingkas = Tema & {
  kontrak: Kontrak[]
  kuota: number
  terpakai: number
  sisa: number
}

export type PendingEvidence = {
  id: string
  contractId: string
  mediaNama: string
  temaNama: string
  itemDeskripsi: string
  judul: string
  jumlah: number
  tanggal: string
  oleh: string
}

export type Overview = {
  today: string
  until: string | null
  stats: {
    totalKuota: number
    totalTerpakai: number
    totalSisa: number
    kontrak: number
    kontrakAktif: number
    itemSelesai: number
    itemTotal: number
  }
  tema: TemaRingkas[]
  nearing: (Kontrak & { temaNama: string })[]
  exhausted: (ItemSlot & { mediaNama: string; temaNama: string; kontrakId: string })[]
  over: (ItemSlot & { mediaNama: string; temaNama: string; kontrakId: string })[]
  arsip: (Kontrak & { temaNama: string })[]
  pendingEvidence: PendingEvidence[]
}

export type RecapBlock = {
  tema: string
  rows: { media: string; lines: { deskripsi: string; kuota: number; sisa: number }[] }[]
}

/** Cumulative slot usage per tema per month. The dashboard line chart reads this
 *  so it can show what a contract has spent by a given month, not raw spikes. */
export type Trend = {
  today: string
  months: string[]
  tema: { id: string; nama: string; kuota: number; points: { month: string; terpakai: number }[] }[]
  total: { month: string; terpakai: number }[]
  aktivitas: { month: string; pakai: number; kembali: number }[]
  totalKuota: number
}

export type Recap = { tanggal: string; blocks: RecapBlock[]; text: string }

export type Master = { tema: Tema[]; media: Media[]; jenisSlot: JenisSlot[] }

export type RiwayatRow = {
  id: string
  itemSlotId: string
  tipe: 'pakai' | 'kembali' | 'kuota'
  jumlah: number
  tanggal: string
  judul: string
  link: string
  bukti: string
  alasan: string
  oleh: string
  pada: string
  buktiDilengkapiOleh?: string
  buktiDilengkapiPada?: string
}

/** One row of the contract trail. `perubahan` holds raw values so the panel can
 *  format money and dates with the same helpers used everywhere else. */
export type AuditKontrak = {
  id: string
  kontrakId: string
  temaNama: string
  mediaNama: string
  nomor: string
  aksi:
    | 'dibuat'
    | 'diubah'
    | 'diarsipkan'
    | 'dipulihkan'
    | 'item-ditambah'
    | 'item-dihapus'
    | 'dihapus'
  perubahan: { field: string; dari: string | number | boolean | null; ke: string | number | boolean | null }[]
  oleh: string
  pada: string
}

/** A slot-usage row as it appears inside the contract trail. The mutation record
 *  already carries the evidence link; `itemDeskripsi` is joined in by the server
 *  so the panel can name which item was used. */
export type SlotKontrak = RiwayatRow & { itemDeskripsi: string }

/** One file in data/backups. `isi` is null when the file cannot be parsed, which
 *  is exactly the case an admin needs to see before trusting it. */
export type Cadangan = {
  nama: string
  jenis: 'harian' | 'manual' | 'lain'
  bytes: number
  pada: string
  isi: {
    users: number
    tema: number
    media: number
    kontrak: number
    itemSlot: number
    mutasi: number
    logKontrak: number
  } | null
}
