import { useCallback, useEffect, useMemo, useState } from 'react'
import { ApiError, api } from '../lib/api'
import { tanggalLengkap, todayISO } from '../lib/format'
import type { Master, Recap } from '../lib/types'
import { PageHead } from '../components/Shell'
import {
  Button, EmptyState, ErrorState, Field, Input, LoadingRows, cx, useToast,
} from '../components/ui'

/* The synchronous path runs first because it needs no permission prompt and cannot
   hang. The async Clipboard API is the fallback, raced against a deadline: an
   unresolved write keeps the button silent and blocks the WhatsApp handoff. */
function salinManual(text: string): boolean {
  const sebelumnya = document.activeElement as HTMLElement | null
  const ta = document.createElement('textarea')
  ta.value = text
  ta.setAttribute('readonly', '')
  ta.setAttribute('aria-hidden', 'true')
  ta.style.position = 'fixed'
  ta.style.top = '-1000px'
  ta.style.opacity = '0'
  document.body.appendChild(ta)
  ta.select()
  ta.setSelectionRange(0, text.length)
  let ok = false
  try {
    ok = document.execCommand('copy')
  } catch {
    ok = false
  }
  document.body.removeChild(ta)
  /* The temporary field steals focus, so a keyboard user would lose their place
     on the button they pressed. Put it back where it was. */
  if (sebelumnya && typeof sebelumnya.focus === 'function') sebelumnya.focus()
  return ok
}

function salin(text: string): Promise<void> {
  if (salinManual(text)) return Promise.resolve()
  if (!navigator.clipboard?.writeText) {
    return Promise.reject(new Error('Papan klip tidak tersedia di peramban ini.'))
  }
  return Promise.race([
    navigator.clipboard.writeText(text),
    new Promise<void>((_, reject) =>
      window.setTimeout(() => reject(new Error('Papan klip tidak merespons.')), 800)
    ),
  ])
}

export default function RekapPage() {
  const { push } = useToast()
  const [master, setMaster] = useState<Master | null>(null)
  const [tanggal, setTanggal] = useState(todayISO())
  const [pilihTema, setPilihTema] = useState<string[]>([])
  const [hideEnded, setHideEnded] = useState(true)
  const [data, setData] = useState<Recap | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [detail, setDetail] = useState(false)

  useEffect(() => {
    api.master().then(setMaster).catch(() => undefined)
  }, [])

  const load = useCallback(() => {
    setLoading(true)
    setError(null)
    api
      .recap({ until: tanggal, temaIds: pilihTema, hideEnded })
      .then(setData)
      .catch((e) => setError(e instanceof ApiError ? e.message : 'Rekap gagal disusun.'))
      .finally(() => setLoading(false))
  }, [tanggal, pilihTema, hideEnded])

  useEffect(() => {
    const t = window.setTimeout(load, 180)
    return () => window.clearTimeout(t)
  }, [load])

  const jumlahBaris = useMemo(
    () => (data ? data.blocks.reduce((a, b) => a + b.rows.length, 0) : 0),
    [data]
  )

  function toggleTema(id: string) {
    setPilihTema((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]))
  }

  /* The text travels inside the wa.me link, so no clipboard step is needed here
     and none can fail. Opening in the click keeps the popup blocker satisfied. */
  function kirimWa() {
    if (!data) return
    window.open(`https://wa.me/?text=${encodeURIComponent(data.text)}`, '_blank', 'noopener')
    push('ok', 'WhatsApp dibuka dengan teks sudah terisi. Tinggal pilih grup, lalu kirim.')
  }

  return (
    <>
      <PageHead
        kicker="Rekap"
        title="Sisa slot untuk WhatsApp"
        intro="Rekap disusun dari pemakaian sampai tanggal yang dipilih. Salin teksnya, atau buka WhatsApp dengan teks sudah terisi."
      />

      <div className="mx-auto max-w-[1280px] px-4 py-5 sm:px-6">
        <div className="grid gap-4 lg:grid-cols-[320px_minmax(0,1fr)] lg:gap-5">
          {/* kontrol */}
          <div className="space-y-3 lg:sticky lg:top-[76px] lg:self-start">
            <div className="rounded-card border border-line bg-surface px-4 py-4 shadow-soft">
              <Field label="Tanggal rekap" htmlFor="r-tanggal" hint="Hanya pemakaian sampai tanggal ini yang dihitung.">
                <Input id="r-tanggal" type="date" value={tanggal} onChange={(e) => setTanggal(e.target.value)} />
              </Field>

              <fieldset className="mt-4 border-t border-lineSoft pt-3.5">
                <legend className="text-[10.5px] font-semibold uppercase tracking-[0.1em] text-faint">
                  Tema yang dimasukkan
                </legend>
                <div className="mt-1.5 space-y-0.5">
                  {master === null && <p className="text-[12.5px] text-faint">Memuat daftar tema.</p>}
                  {master?.tema.map((t) => {
                    const on = pilihTema.length === 0 || pilihTema.includes(t.id)
                    return (
                      <label
                        key={t.id}
                        className="flex min-h-11 cursor-pointer items-center gap-2.5 rounded px-1 text-[12.5px] text-ink transition-colors hover:bg-surfaceSoft"
                      >
                        <input
                          type="checkbox"
                          className="h-4 w-4 accent-[#8FB8FF]"
                          checked={on}
                          onChange={() => toggleTema(t.id)}
                        />
                        <span className={cx(!on && 'text-faint')}>{t.nama}</span>
                      </label>
                    )
                  })}
                </div>
                <p className="mt-2 text-[11.5px] leading-snug text-faint">
                  {pilihTema.length === 0
                    ? 'Semua tema dimasukkan. Pilih satu untuk mempersempit.'
                    : `${pilihTema.length} tema dipilih.`}
                </p>
              </fieldset>

              <label className="mt-3 flex min-h-11 cursor-pointer items-center gap-2.5 rounded border-t border-lineSoft px-1 pt-3 text-[12.5px] text-ink transition-colors hover:bg-surfaceSoft">
                <input
                  type="checkbox"
                  className="h-4 w-4 accent-[#8FB8FF]"
                  checked={hideEnded}
                  onChange={(e) => setHideEnded(e.target.checked)}
                />
                Sembunyikan kontrak yang sudah berakhir
              </label>
            </div>

            <div className="flex flex-col gap-2">
              <Button variant="primary" onClick={kirimWa} disabled={!data || loading}>
                Kirim ke WhatsApp
              </Button>
              <Button
                variant="outline"
                disabled={!data || loading}
                onClick={() =>
                  data &&
                  salin(data.text)
                    .then(() => push('ok', 'Teks rekap disalin ke papan klip.'))
                    .catch(() => push('bad', 'Teks tidak bisa disalin. Pilih teksnya manual.'))
                }
              >
                Salin teks
              </Button>
            </div>
          </div>

          {/* pratinjau */}
          <div className="overflow-hidden rounded-card border border-line bg-surface shadow-soft">
            <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 border-b border-lineSoft px-4 py-3.5 sm:px-5">
              <h2 className="text-[14px] font-bold tracking-[-0.015em] text-ink">Pratinjau teks</h2>
              <p className="font-mono text-[11.5px] tabular-nums text-muted">
                {loading ? 'menyusun' : `${jumlahBaris} media · ${data?.blocks.length ?? 0} tema`}
              </p>
            </div>

            {loading && (
              <div className="px-4 py-2 sm:px-5">
                <LoadingRows rows={5} />
              </div>
            )}

            {!loading && error && (
              <div className="p-4 sm:p-5">
                <ErrorState message={error} onRetry={load} />
              </div>
            )}

            {!loading && !error && data && data.blocks.length === 0 && (
              <div className="p-4 sm:p-5">
                <EmptyState
                  title="Tidak ada kontrak untuk tanggal ini"
                  body="Semua kontrak pada tema terpilih sudah berakhir, atau belum ada kontrak sama sekali. Matikan saringan kontrak berakhir atau pilih tanggal lain."
                  action={
                    hideEnded ? (
                      <Button variant="outline" onClick={() => setHideEnded(false)}>
                        Tampilkan kontrak berakhir
                      </Button>
                    ) : undefined
                  }
                />
              </div>
            )}

            {!loading && !error && data && data.blocks.length > 0 && (
              <div className="px-4 pb-4 pt-3 sm:px-5">
                <p className="font-mono text-[11px] text-faint">
                  Per {tanggalLengkap(data.tanggal)} · tanda bintang akan menjadi tebal di WhatsApp
                </p>

                {/* The preview is the artefact that gets pasted into WhatsApp, so it
                    sits on its own inset surface and keeps monospace alignment. */}
                <pre className="mt-2.5 overflow-x-auto whitespace-pre-wrap break-words rounded border border-line bg-surfaceInset px-4 py-3.5 font-mono text-[12px] leading-[1.7] text-ink shadow-inset">
{data.text}
                </pre>

                <button
                  type="button"
                  onClick={() => setDetail((v) => !v)}
                  className="-ml-2 mt-1.5 inline-flex min-h-11 items-center rounded px-2 text-[12px] font-semibold text-accentStrong underline decoration-1 underline-offset-2 hover:bg-accentSoft hover:text-accentDeep"
                  aria-expanded={detail}
                  aria-controls="rincian-media"
                >
                  {detail ? 'Sembunyikan rincian' : 'Lihat rincian per media'}
                </button>

                {detail && (
                  <div id="rincian-media" className="mt-3 space-y-4">
                    {data.blocks.map((b) => (
                      <div key={b.tema} className="rounded border border-lineSoft">
                        <h3 className="border-b border-lineSoft bg-surfaceSoft px-3 py-2 text-[12.5px] font-bold text-ink">
                          {b.tema}
                        </h3>
                        <div className="px-3">
                          {b.rows.map((r) => (
                            <div key={r.media} className="border-b border-lineSoft py-2">
                              <p className="text-[12.5px] font-medium text-ink">{r.media}</p>
                              <ul className="mt-0.5">
                                {r.lines.map((l, i) => (
                                  <li
                                    key={i}
                                    className="flex items-baseline justify-between gap-3 font-mono text-[11.5px] text-muted"
                                  >
                                    <span className="min-w-0 truncate">
                                      {l.kuota} {l.deskripsi}
                                    </span>
                                    <span className={cx('shrink-0', l.sisa < 0 ? 'text-bad' : l.sisa === 0 ? 'text-warn' : 'text-ink')}>
                                      sisa {l.sisa}
                                    </span>
                                  </li>
                                ))}
                              </ul>
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </>
  )
}