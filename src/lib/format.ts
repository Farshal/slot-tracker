const BULAN = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
]

const HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu']

/** '2026-12-03' -> '3 Desember 2026' */
export function tanggalPanjang(iso: string): string {
  if (!iso) return 'tanpa tanggal'
  const [y, m, d] = iso.split('-').map(Number)
  if (!y || !m || !d) return iso
  return `${d} ${BULAN[m - 1]} ${y}`
}

/** '2026-12-03' -> '3 Des 2026' */
export function tanggalPendek(iso: string): string {
  if (!iso) return 'tanpa tanggal'
  const [y, m, d] = iso.split('-').map(Number)
  if (!y || !m || !d) return iso
  return `${d} ${BULAN[m - 1].slice(0, 3)} ${y}`
}

/** '2026-12-03' -> 'Selasa, 3 Desember 2026' */
export function tanggalLengkap(iso: string): string {
  if (!iso) return 'tanpa tanggal'
  const [y, m, d] = iso.split('-').map(Number)
  if (!y || !m || !d) return iso
  const hari = HARI[new Date(Date.UTC(y, m - 1, d)).getUTCDay()]
  return `${hari}, ${d} ${BULAN[m - 1]} ${y}`
}

/** ISO timestamp -> '8 Des 2026, 09.06' */
export function waktuCatat(iso: string): string {
  if (!iso) return ''
  const dt = new Date(iso)
  if (Number.isNaN(dt.getTime())) return iso
  const dd = dt.getDate()
  const mm = BULAN[dt.getMonth()].slice(0, 3)
  const yy = dt.getFullYear()
  const hh = String(dt.getHours()).padStart(2, '0')
  const mi = String(dt.getMinutes()).padStart(2, '0')
  return `${dd} ${mm} ${yy}, ${hh}.${mi}`
}

export function todayISO(): string {
  const n = new Date()
  const mm = String(n.getMonth() + 1).padStart(2, '0')
  const dd = String(n.getDate()).padStart(2, '0')
  return `${n.getFullYear()}-${mm}-${dd}`
}

/** Indonesian rupiah, no decimals. */
export function rupiah(v: number | null): string {
  if (v === null || v === undefined || Number.isNaN(v)) return 'tanpa nilai'
  return 'Rp' + v.toLocaleString('id-ID', { maximumFractionDigits: 0 })
}

export function angka(v: number): string {
  return v.toLocaleString('id-ID')
}

/** 'aktif' -> 'Aktif', 'hampir-berakhir' -> 'Hampir berakhir' */
export function labelStatus(s: string): string {
  const map: Record<string, string> = {
    'akan-datang': 'Akan datang',
    aktif: 'Aktif',
    'hampir-berakhir': 'Hampir berakhir',
    berakhir: 'Berakhir',
    'tanpa-tanggal': 'Tanpa tanggal',
  }
  return map[s] ?? s
}

export function labelTipe(t: string): string {
  const map: Record<string, string> = {
    pakai: 'Pakai slot',
    kembali: 'Kembalikan slot',
    kuota: 'Ubah kuota',
  }
  return map[t] ?? t
}

/**
 * Days remaining, in words. A contract that already passed its end date would
 * otherwise read "-5 hari", which looks like a bug rather than a fact.
 */
export function labelSisaHari(hari: number | null): string {
  if (hari === null) return 'tanpa tanggal'
  if (hari === 0) return 'hari ini'
  if (hari > 0) return `${hari} hari lagi`
  return `${Math.abs(hari)} hari lalu`
}