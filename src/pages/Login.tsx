import { useState } from 'react'
import { ArrowRight, KeyRound, Mail, ShieldCheck } from 'lucide-react'
import { ApiError, api } from '../lib/api'
import type { User } from '../lib/types'
import { Button, Field, Input } from '../components/ui'
import { Highlight, OrbitMotion } from '../components/fx'
import { AmbientBackground } from '../components/ambient'

/**
 * The door. It has the same canvas as the app behind it, so signing in feels
 * like entering the room rather than opening a different product.
 *
 * Left: who this belongs to, on the lit brand gradient. Right: the form, on a
 * slab of glass. The only saturated fill on the page is the submit button.
 */
export default function Login({ onLogin }: { onLogin: (u: User) => void }) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (busy) return
    setError(null)
    setBusy(true)
    try {
      const { user } = await api.login(email.trim(), password)
      onLogin(user)
    } catch (err) {
      setError(
        err instanceof ApiError && err.status === 401
          ? 'Email atau kata sandi tidak cocok. Periksa kembali, lalu coba lagi.'
          : err instanceof ApiError
            ? err.message
            : 'Terjadi kesalahan yang tidak terduga.',
      )
      setBusy(false)
    }
  }

  return (
    <div className="relative min-h-dvh lg:grid lg:grid-cols-[1.02fr_1fr]">
      <AmbientBackground />

      {/* ----------------------------------------------------------- identity
          The brand panel is a lit gradient plate, not a photo and not a flat
          navy block: blue from the top left into violet at the bottom right,
          with the Komdigi wordmark held on white so the official colours are
          never altered. */}
      <section className="relative flex flex-col justify-between overflow-hidden px-6 py-9 sm:px-10 lg:min-h-dvh lg:px-14 lg:py-12">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-br from-[#12224A] via-[#111A33] to-[#0A0F1C]"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -left-32 -top-40 h-[520px] w-[520px] animate-aurora rounded-full bg-[radial-gradient(closest-side,rgba(37,99,235,0.55),transparent)] blur-2xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-48 -right-24 h-[560px] w-[560px] animate-aurora rounded-full bg-[radial-gradient(closest-side,rgba(123,107,240,0.45),transparent)] blur-2xl [animation-delay:-7s]"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_right,rgba(148,175,228,0.055)_1px,transparent_1px),linear-gradient(to_bottom,rgba(148,175,228,0.055)_1px,transparent_1px)] bg-[size:34px_34px] [mask-image:radial-gradient(110%_80%_at_30%_20%,black,transparent_75%)]"
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 right-0 hidden w-px bg-gradient-to-b from-transparent via-white/15 to-transparent lg:block"
        />

        <div className="relative">
          {/* The official wordmark is dark by design. It sits on a white plate
              rather than being recoloured, which would misrepresent the brand
              and would disappear against this panel. */}
          <span className="inline-flex rounded-2xl bg-white p-4 shadow-[0_18px_40px_-18px_rgba(0,0,0,0.8)] sm:p-5">
            <img
              src="/logo-komdigi.png"
              alt="Logo Kementerian Komunikasi dan Digital"
              width={1161}
              height={824}
              className="h-[92px] w-auto sm:h-[124px] lg:h-[136px]"
            />
          </span>
        </div>

        <div className="relative mt-10 lg:mt-0">
          <p className="flex items-center gap-2 font-mono text-[10px] font-medium uppercase tracking-[0.17em] text-accentDeep/80">
            <span aria-hidden="true" className="h-1 w-1 rounded-full bg-accentDeep/80" />
            Tim Pengelolaan Ekosistem &amp; Kerja Sama Media
          </p>
          <h1 className="mt-3 text-[34px] font-bold leading-[1.02] tracking-[-0.035em] text-white sm:text-[42px]">
            Setiap slot,
            <br />
            <span className="text-brand">tercatat rapi.</span>
          </h1>
          <p className="mt-4 max-w-[38ch] text-[13.5px] leading-relaxed text-white/65">
            Pemantauan sisa slot kontrak media, rekap siap kirim WhatsApp, dan riwayat setiap
            perubahan — dalam satu register.
          </p>

          <ul className="mt-7 space-y-2.5">
            {[
              'Sisa slot per tema dan per kontrak',
              'Bukti pemakaian menempel pada catatannya',
              'Riwayat perubahan tidak bisa dihapus diam-diam',
            ].map((item) => (
              <li key={item} className="flex items-start gap-2.5 text-[12.5px] leading-snug text-white/70">
                <ShieldCheck size={14} className="mt-px shrink-0 text-mintDeep" aria-hidden="true" />
                {item}
              </li>
            ))}
          </ul>
        </div>

        <p className="relative mt-10 hidden font-mono text-[10px] uppercase tracking-[0.12em] text-white/30 lg:block">
          Kementerian Komunikasi dan Digital
        </p>
      </section>

      {/* --------------------------------------------------------------- form */}
      <section className="relative flex items-center px-5 py-10 sm:px-10 lg:px-14">
        <div className="mx-auto w-full max-w-[400px]">
          <div className="glass spot relative overflow-hidden px-5 py-6 sm:px-7 sm:py-7">
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/25 to-transparent"
            />

            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-[21px] font-bold tracking-[-0.025em] text-ink">
                  Masuk ke <Highlight type="underline" color="#8FB8FF" strokeWidth={2} padding={2}>Slot Tracker</Highlight>
                </h2>
                <p className="mt-1.5 text-[12.5px] leading-relaxed text-muted">
                  Gunakan akun email yang terdaftar di tim. Hanya anggota tim yang punya akses.
                </p>
              </div>
              <OrbitMotion className="hidden h-11 w-11 shrink-0 opacity-70 sm:block" />
            </div>

            <form onSubmit={submit} className="mt-6 space-y-4" noValidate>
              <Field label="Email" htmlFor="email">
                <div className="relative">
                  <Mail
                    size={14}
                    className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-faint"
                    aria-hidden="true"
                  />
                  <Input
                    id="email"
                    type="email"
                    autoComplete="username"
                    autoFocus
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="nama@instansi.go.id"
                    className="pl-9"
                  />
                </div>
              </Field>

              <Field label="Kata sandi" htmlFor="password">
                <div className="relative">
                  <KeyRound
                    size={14}
                    className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-faint"
                    aria-hidden="true"
                  />
                  <Input
                    id="password"
                    type="password"
                    autoComplete="current-password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="pl-9"
                  />
                </div>
              </Field>

              {error && (
                <p
                  role="alert"
                  className="animate-riseIn rounded-lg border border-badLine bg-badSoft px-3 py-2 text-[12px] leading-relaxed text-bad"
                >
                  {error}
                </p>
              )}

              <Button type="submit" variant="primary" disabled={busy} className="group w-full">
                {busy ? (
                  <span className="flex items-center gap-2">
                    <span
                      aria-hidden="true"
                      className="h-3 w-3 animate-spin rounded-full border-[1.5px] border-white/30 border-t-white"
                    />
                    Memeriksa akun
                  </span>
                ) : (
                  <>
                    Masuk
                    <ArrowRight
                      size={14}
                      className="transition-transform duration-200 ease-settle group-hover:translate-x-0.5"
                      aria-hidden="true"
                    />
                  </>
                )}
              </Button>
            </form>
          </div>

          <div className="mt-4 rounded-card border border-dashed border-white/[0.10] bg-white/[0.025] px-4 py-3.5 backdrop-blur-sm">
            <p className="font-mono text-[9.5px] uppercase tracking-[0.14em] text-faint">
              Akun contoh
            </p>
            <p className="mt-1.5 text-[12px] leading-relaxed text-muted">
              <span className="font-semibold text-ink">fyuzka@gmail.com</span> dengan kata sandi{' '}
              <span className="rounded border border-white/[0.08] bg-black/30 px-1.5 py-0.5 font-mono text-[11px] text-ink">
                kontrak2026
              </span>
              . Dibuat oleh data contoh saat aplikasi pertama kali dijalankan.
            </p>
          </div>
        </div>
      </section>
    </div>
  )
}