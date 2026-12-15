import test from 'node:test'
import assert from 'node:assert/strict'
import { localBackupReadiness, readinessSummary } from '../server/db.js'

test('readiness summary reports only whether any seeded-password account remains', () => {
  assert.deepEqual(readinessSummary([
    { id: 'changed', gantiSandiPada: '2026-12-10T12:00:00.000Z', hash: 'secret' },
    { id: 'unchanged', hash: 'secret' },
  ]), { sandiBawaanAktif: true })
  assert.deepEqual(readinessSummary([
    { id: 'changed', gantiSandiPada: '2026-12-10T12:00:00.000Z', hash: 'secret' },
  ]), { sandiBawaanAktif: false })
  assert.deepEqual(readinessSummary([]), { sandiBawaanAktif: false })
})

test('local backup readiness selects the newest parseable snapshot only', () => {
  const valid = { nama: 'new.json', pada: '2026-12-11T10:00:00.000Z', isi: { users: 2, kontrak: 1 } }
  const backups = [
    { nama: 'broken.json', pada: '2026-12-11T11:00:00.000Z', isi: null },
    { nama: 'empty.json', pada: '2026-12-11T09:00:00.000Z', isi: { users: 0, kontrak: 0 } },
    { nama: 'old.json', pada: '2026-12-10T10:00:00.000Z', isi: { users: 1, kontrak: 0 } },
    valid,
  ]
  assert.deepEqual(localBackupReadiness(backups), { ada: true, terbaru: valid })
  assert.deepEqual(backups
    .filter((backup) => backup.isi?.users > 0)
    .sort((a, b) => (a.pada < b.pada ? 1 : -1))[0], valid)
  assert.deepEqual(localBackupReadiness([{ nama: 'broken.json', pada: '2026-12-11T11:00:00.000Z', isi: null }]), {
    ada: false,
    terbaru: null,
  })
})
