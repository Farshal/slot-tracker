import test from 'node:test'
import assert from 'node:assert/strict'
import { attachEvidence, buildOverview, pendingEvidence } from '../server/db.js'

test('pending evidence includes only active usage rows missing both proof types', () => {
  const data = {
    tema: [{ id: 't1', nama: 'Kampanye', diarsipkan: false }],
    media: [{ id: 'm1', nama: 'Media A' }],
    kontrak: [
      { id: 'k1', temaId: 't1', mediaId: 'm1', diarsipkan: false },
      { id: 'k2', temaId: 't1', mediaId: 'm1', diarsipkan: true },
    ],
    itemSlot: [
      { id: 'i1', kontrakId: 'k1', deskripsi: 'Artikel' },
      { id: 'i2', kontrakId: 'k2', deskripsi: 'Video' },
    ],
    mutasi: [
      { id: 'u1', itemSlotId: 'i1', tipe: 'pakai', jumlah: 1, tanggal: '2026-12-10', judul: 'Rilis A', oleh: 'Admin 1' },
      { id: 'u2', itemSlotId: 'i1', tipe: 'pakai', jumlah: 1, link: 'https://example.com', oleh: 'Admin 1' },
      { id: 'u3', itemSlotId: 'i1', tipe: 'pakai', jumlah: 1, bukti: 'proof.png', oleh: 'Admin 1' },
      { id: 'u4', itemSlotId: 'i1', tipe: 'kembali', jumlah: 1 },
      { id: 'u5', itemSlotId: 'i2', tipe: 'pakai', jumlah: 1 },
    ],
  }

  assert.deepEqual(pendingEvidence(data), [{
    id: 'u1', contractId: 'k1', mediaNama: 'Media A', temaNama: 'Kampanye',
    itemDeskripsi: 'Artikel', judul: 'Rilis A', jumlah: 1, tanggal: '2026-12-10', oleh: 'Admin 1',
  }])
})

test('overview exposes pending evidence from the current register', () => {
  const data = {
    tema: [{ id: 't1', nama: 'Kampanye', urutan: 1, diarsipkan: false }],
    media: [{ id: 'm1', nama: 'Media A', pic: '', telepon: '' }],
    jenisSlot: [],
    kontrak: [{ id: 'k1', temaId: 't1', mediaId: 'm1', diarsipkan: false, tglMulai: '2026-12-01', tglBerakhir: '2026-12-31' }],
    itemSlot: [{ id: 'i1', kontrakId: 'k1', deskripsi: 'Artikel', kuotaAwal: 2, urutan: 1 }],
    mutasi: [{ id: 'u1', itemSlotId: 'i1', tipe: 'pakai', jumlah: 1, tanggal: '2026-12-10', oleh: 'Admin 1' }],
  }

  assert.equal(buildOverview(undefined, data).pendingEvidence[0].id, 'u1')
})

test('attaching proof preserves original usage attribution and records completion attribution', () => {
  const data = { mutasi: [{ id: 'u1', tipe: 'pakai', oleh: 'Admin awal', pada: '2026-12-01T10:00:00Z' }] }
  const result = attachEvidence(data, {
    mutationId: 'u1', link: 'https://example.com/post', bukti: '',
    oleh: 'Admin berikutnya', pada: '2026-12-11T10:00:00Z',
  })

  assert.equal(result.mutation.oleh, 'Admin awal')
  assert.equal(result.mutation.pada, '2026-12-01T10:00:00Z')
  assert.equal(result.mutation.buktiDilengkapiOleh, 'Admin berikutnya')
  assert.equal(result.mutation.buktiDilengkapiPada, '2026-12-11T10:00:00Z')
  assert.equal(pendingEvidence({
    kontrak: [{ id: 'k1', temaId: 't1', mediaId: 'm1' }],
    tema: [{ id: 't1', nama: 'Kampanye' }],
    media: [{ id: 'm1', nama: 'Media A' }],
    itemSlot: [{ id: 'i1', kontrakId: 'k1', deskripsi: 'Artikel' }],
    mutasi: data.mutasi,
  }).length, 0)
})

test('attaching proof rejects missing rows and non-usage mutations', () => {
  assert.deepEqual(attachEvidence({ mutasi: [] }, { mutationId: 'missing' }), { error: 'not-found' })
  assert.deepEqual(attachEvidence({ mutasi: [{ id: 'u2', tipe: 'kembali' }] }, { mutationId: 'u2' }), { error: 'not-usage' })
})
