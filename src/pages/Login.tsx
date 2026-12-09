import { useState } from 'react'
import { ApiError, api } from '../lib/api'
import type { User } from '../lib/types'
import { Button, Field, Input } from '../components/ui'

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
            : 'Terjadi kesalahan yang tidak terduga.'
      )
      setBusy(false)
    }
  }

  return (
    <div className="min-h-dvh bg-paper lg:grid lg:grid-cols-[1.05fr_1fr]">
      {/* The left panel is the only dark surface in the product. It carries the
          identity of the owner, so the login screen says whose tool this is
          before it asks for a password. */}
      <section className="relative flex flex-col justify-center overflow-hidden bg-gradient-to-br from-navySoft via-[#101A2C] to-paper px-6 py-12 text-white sm:px-10 lg:min-h-dvh lg:px-14">
        {/* Three light sources: blue, violet, mint. They give the dark panel
            depth and tie it to the tinted cards used inside the app. */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-24 -top-32 h-[420px] w-[420px] rounded-full bg-[radial-gradient(closest-side,rgba(37,99,235,0.55),rgba(37,99,235,0))]"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-40 -left-32 h-[460px] w-[460px] rounded-full bg-[radial-gradient(closest-side,rgba(91,75,214,0.42),rgba(91,75,214,0))]"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 right-0 h-[320px] w-[320px] rounded-full bg-[radial-gradient(closest-side,rgba(11,124,106,0.34),rgba(11,124,106,0))]"
        />

        <div className="relative">
          {/* The official wordmark is dark by design. It sits on a white plate
              rather than being recoloured, which would misrepresent the brand
              and would disappear against this panel. */}
          <span className="inline-flex rounded-2xl bg-white p-5 shadow-[0_18px_40px_-18px_rgba(0,0,0,0.75)]">
            <img
              src="/logo-komdigi.png"
              alt="Logo Kementerian Komunikasi dan Digital"
              width={1161}
              height={824}
              className="h-[124px] w-auto sm:h-[148px]"
            />
          </span>

          <p className="mt-8 font-mono text-[10.5px] font-medium uppercase tracking-[0.16em] text-white/55">
            Tim Pengelolaan Ekosistem &amp; Kerja Sama Media
          </p>
          <h1 className="mt-2.5 text-[32px] font-bold leading-[1.05] tracking-[-0.03em] sm:text-[40px]">
            Slot Tracker
          </h1>
          <p className="mt-3 max-w-[34ch] text-[14px] leading-relaxed text-white/70">
            Pemantauan sisa slot kontrak media, rekap WhatsApp, dan riwayat setiap perubahan.
          </p>
        </div>
      </section>

      <section className="flex items-center px-5 py-10 sm:px-10 lg:px-14">
        <div className="w-full max-w-[388px]">
          <div className="rounded-xl2 border border-line bg-surface px-5 py-6 shadow-lift sm:px-7 sm:py-7">
            <h2 className="text-[21px] font-bold tracking-[-0.02em] text-ink">Masuk ke Slot Tracker</h2>
            <p className="mt-1.5 text-[13px] leading-relaxed text-muted">
              Gunakan akun email yang terdaftar di tim. Hanya sembilan anggota tim yang punya
              akses.
            </p>

            <form onSubmit={submit} className="mt-6 space-y-4" noValidate>
              <Field label="Email" htmlFor="email">
                <Input
                  id="email"
                  type="email"
                  autoComplete="username"
                  autoFocus
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="nama@instansi.go.id"
                />
              </Field>

              <Field label="Kata sandi" htmlFor="password">
                <Input
                  id="password"
                  type="password"
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </Field>

              {error && (
                <p
                  role="alert"
                  className="rounded border border-badLine bg-badSoft px-3 py-2 text-[12.5px] leading-relaxed text-bad"
                >
                  {error}
                </p>
              )}

              <Button type="submit" variant="primary" disabled={busy} className="w-full">
                {busy ? 'Memeriksa akun' : 'Masuk'}
              </Button>
            </form>
          </div>

          <div className="mt-5 rounded-card border border-dashed border-lineStrong bg-surfaceSoft px-4 py-3.5">
            <p className="font-mono text-2xs uppercase tracking-[0.14em] text-faint">
              Akun contoh
            </p>
            <p className="mt-1.5 text-[12.5px] leading-relaxed text-muted">
              <span className="font-semibold text-ink">fyuzka@gmail.com</span> dengan kata sandi{' '}
              <span className="font-mono text-[12px] text-ink">kontrak2026</span>. Akun ini
              dibuat oleh data contoh saat aplikasi pertama kali dijalankan.
            </p>
          </div>
        </div>
      </section>
    </div>
  )
}