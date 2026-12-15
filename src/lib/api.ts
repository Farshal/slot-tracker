import type {
  Overview, Recap, Master, Kontrak, Tema, Media, JenisSlot, RiwayatRow, ItemSlot,
  AuditKontrak, SlotKontrak, Cadangan, Trend,
} from './types'

export class ApiError extends Error {
  status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

async function req<T>(path: string, init?: RequestInit): Promise<T> {
  let res: Response
  try {
    res = await fetch(`/api${path}`, {
      credentials: 'same-origin',
      headers: init?.body ? { 'Content-Type': 'application/json' } : undefined,
      ...init,
    })
  } catch {
    throw new ApiError(0, 'Tidak bisa menghubungi server. Pastikan API berjalan di port 5181.')
  }
  const text = await res.text()
  const data = text ? JSON.parse(text) : null
  if (!res.ok) {
    throw new ApiError(res.status, data?.error ?? `Permintaan gagal (${res.status}).`)
  }
  return data as T
}

const body = (v: unknown) => JSON.stringify(v)

export const api = {
  login: (email: string, password: string) =>
    req<{ user: { id: string; nama: string; email: string } }>('/auth/login', {
      method: 'POST',
      body: body({ email, password }),
    }),
  logout: () => req<{ ok: true }>('/auth/logout', { method: 'POST' }),
  me: () => req<{ user: { id: string; nama: string; email: string } }>('/auth/me'),

  overview: (until?: string) =>
    req<Overview>(`/overview${until ? `?until=${encodeURIComponent(until)}` : ''}`),
  trend: (bulan = 6) => req<Trend>(`/trend?bulan=${bulan}`),
  recap: (p: { until: string; temaIds: string[]; hideEnded: boolean }) => {
    const q = new URLSearchParams({ until: p.until })
    if (p.temaIds.length) q.set('tema', p.temaIds.join(','))
    if (!p.hideEnded) q.set('hideEnded', '0')
    return req<Recap>(`/recap?${q.toString()}`)
  },
  master: () => req<Master>('/master'),

  createTema: (nama: string) => req<Tema>('/tema', { method: 'POST', body: body({ nama }) }),
  updateTema: (id: string, patch: Partial<Pick<Tema, 'nama' | 'urutan' | 'diarsipkan'>>) =>
    req<Tema>(`/tema/${id}`, { method: 'PUT', body: body(patch) }),

  createMedia: (v: { nama: string; pic?: string; telepon?: string; catatan?: string }) =>
    req<Media>('/media', { method: 'POST', body: body(v) }),
  updateMedia: (id: string, patch: Partial<Omit<Media, 'id'>>) =>
    req<Media>(`/media/${id}`, { method: 'PUT', body: body(patch) }),

  createJenisSlot: (nama: string) =>
    req<JenisSlot>('/jenis-slot', { method: 'POST', body: body({ nama }) }),

  updateJenisSlot: (id: string, nama: string) =>
    req<JenisSlot>(`/jenis-slot/${id}`, { method: 'PUT', body: body({ nama }) }),

  createKontrak: (v: {
    temaId: string
    mediaId: string
    nomor?: string
    tglMulai: string
    tglBerakhir?: string
    nilai?: string | number | null
    catatan?: string
    items: { jenisSlotId?: string | null; deskripsi: string; kuota: number }[]
  }) => req<Kontrak>('/kontrak', { method: 'POST', body: body(v) }),

  updateKontrak: (id: string, patch: Partial<Omit<Kontrak, 'id' | 'items'>>) =>
    req<Kontrak>(`/kontrak/${id}`, { method: 'PUT', body: body(patch) }),
  deleteKontrak: (id: string) => req<{ ok: true }>(`/kontrak/${id}`, { method: 'DELETE' }),

  addItem: (kontrakId: string, v: { jenisSlotId?: string | null; deskripsi: string; kuota: number }) =>
    req<ItemSlot>(`/kontrak/${kontrakId}/item`, { method: 'POST', body: body(v) }),
  deleteItem: (id: string) => req<{ ok: true }>(`/item/${id}`, { method: 'DELETE' }),

  addMutasi: (v: {
    itemSlotId: string
    tipe: 'pakai' | 'kembali' | 'kuota'
    jumlah: number
    tanggal?: string
    judul?: string
    link?: string
    bukti?: string
    alasan?: string
  }) => req<{ mutasi: RiwayatRow }>('/mutasi', { method: 'POST', body: body(v) }),
  deleteMutasi: (id: string) => req<{ ok: true }>(`/mutasi/${id}`, { method: 'DELETE' }),
  lengkapiBukti: (id: string, v: { link?: string; bukti?: string }) =>
    req<{ mutasi: RiwayatRow }>(`/mutasi/${id}/bukti`, { method: 'PATCH', body: body(v) }),

  /* Served through the API so the image stays behind the same login as the
     register; a static folder would be readable by anyone with the URL. */
  buktiUrl: (nama: string) => `/api/bukti/${encodeURIComponent(nama)}`,
  unggahBukti: async (file: File) => {
    /* Raw bytes with the file's own content type, so express.raw parses it.
       Wrapping it in FormData would need a multipart parser on the server. */
    const res = await fetch('/api/bukti', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'content-type': file.type },
      body: file,
    })
    const teks = await res.text()
    const data = teks ? JSON.parse(teks) : null
    if (!res.ok) throw new ApiError(res.status, data?.error ?? 'Gambar gagal diunggah.')
    return data as { nama: string; mime: string; bytes: number; url: string }
  },

  riwayat: (itemId: string) =>
    req<{ item: ItemSlot; riwayat: RiwayatRow[]; state: { kuota: number; terpakai: number; sisa: number } }>(
      `/item/${itemId}/riwayat`,
    ),

  /* Read-only: the trail has no delete route on the server. */
  kontrakLog: (id: string) =>
    req<{ kontrak: Kontrak; log: AuditKontrak[]; slot: SlotKontrak[] }>(`/kontrak/${id}/log`),

  /* The server requires the word RESET before it wipes the register, so the
     caller has to pass it explicitly. */
  reset: (konfirmasi: string) =>
    req<{ ok: true }>('/admin/reset', { method: 'POST', body: body({ konfirmasi }) }),

  backups: () => req<{ daftar: Cadangan[]; folder: string }>('/admin/backup'),
  readiness: () => req<{ sandiBawaanAktif: boolean }>('/admin/readiness'),
  buatBackup: () => req<Cadangan>('/admin/backup', { method: 'POST' }),
  /* Restoring replaces the whole store, so the server demands a typed word and
     drops every session afterwards. The caller must handle the re-login. */
  pulihkanBackup: (nama: string, konfirmasi: string) =>
    req<{ ok: true; nama: string; sebelum: string }>('/admin/restore', {
      method: 'POST',
      body: body({ nama, konfirmasi }),
    }),
}
