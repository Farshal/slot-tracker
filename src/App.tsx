import { useEffect, useState } from 'react'
import { Link, Navigate, Route, Routes, useNavigate } from 'react-router-dom'
import { api } from './lib/api'
import type { User } from './lib/types'
import { Shell } from './components/Shell'
import { ToastProvider } from './components/ui'
import Login from './pages/Login'
import KontrakList from './pages/Kontrak'
import Dashboard from './pages/Dashboard'
import KontrakDetail from './pages/KontrakDetail'
import Rekap from './pages/Rekap'
import Induk from './pages/Induk'

function Boot() {
  return (
    <div className="grid min-h-dvh place-items-center bg-paper px-6">
      <div className="w-full max-w-sm rounded-card border border-line bg-surface px-5 py-5 shadow-lift">
        <p className="font-mono text-2xs uppercase tracking-[0.14em] text-accentStrong">
          Slot Tracker
        </p>
        <p className="mt-3 text-[13.5px] text-muted">Memeriksa sesi masuk.</p>
        <div className="mt-4 space-y-2" aria-hidden="true">
          <div className="h-[3px] w-full animate-pulse rounded-full bg-lineSoft" />
          <div className="h-[3px] w-2/3 animate-pulse rounded-full bg-lineSoft" />
        </div>
      </div>
    </div>
  )
}

function NotFound() {
  return (
    <div className="mx-auto max-w-2xl px-5 py-16 sm:px-8">
      <p className="font-mono text-2xs uppercase tracking-[0.14em] text-accentStrong">404</p>
      <h1 className="mt-2 text-[26px] font-bold tracking-[-0.03em] text-ink">Halaman tidak ditemukan</h1>
      <p className="mt-2 max-w-prose text-[14px] leading-relaxed text-muted">
        Alamat yang Anda buka tidak ada di aplikasi ini. Kemungkinan tautannya sudah berubah
        atau kontraknya dihapus.
      </p>
      <Link
        to="/kontrak"
        className="mt-6 inline-flex min-h-11 items-center rounded border border-line bg-surface px-4 text-[13px] font-semibold text-ink shadow-soft transition-colors hover:border-lineStrong hover:text-accentStrong hover:shadow-lift"
      >
        Kembali ke daftar kontrak
      </Link>
    </div>
  )
}

export default function App() {
  const [user, setUser] = useState<User | null>(null)
  const [booting, setBooting] = useState(true)
  const navigate = useNavigate()

  useEffect(() => {
    let alive = true
    api
      .me()
      .then((r) => {
        if (alive) setUser(r.user)
      })
      .catch(() => {
        if (alive) setUser(null)
      })
      .finally(() => {
        if (alive) setBooting(false)
      })
    return () => {
      alive = false
    }
  }, [])

  if (booting) return <Boot />

  if (!user) {
    return (
      <Login
        onLogin={(u) => {
          setUser(u)
          navigate('/kontrak', { replace: true })
        }}
      />
    )
  }

  return (
    <ToastProvider>
      <Shell
        user={user}
        onLogout={async () => {
          await api.logout().catch(() => undefined)
          setUser(null)
          navigate('/kontrak', { replace: true })
        }}
      >
        <Routes>
          <Route path="/" element={<Navigate to="/dashboard" replace />} />
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/kontrak" element={<KontrakList />} />
          <Route path="/kontrak/:id" element={<KontrakDetail />} />
          <Route path="/rekap" element={<Rekap />} />
          <Route path="/database" element={<Induk />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </Shell>
    </ToastProvider>
  )
}