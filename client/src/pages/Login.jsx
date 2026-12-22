import { useState } from 'react'
import { useNavigate, Link, Navigate } from 'react-router-dom'
import { Sun, Moon } from 'lucide-react'
import api from '../lib/api'
import { useAuth, useTheme } from '../hooks/useSocket'
import PrimaLogo from '../components/PrimaLogo'
import Button from '../components/Button'
import Card from '../components/Card'

export default function Login() {
  const { user, login } = useAuth()
  const { theme, toggleTheme } = useTheme()
  const navigate = useNavigate()
  const [form, setForm] = useState({ email: '', password: '' })
  const [rememberMe, setRememberMe] = useState(false)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  if (user) {
    return <Navigate to={user.role === 'ADMIN' ? '/admin' : '/'} replace />
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      const { data } = await api.post('/auth/login', form)
      login(data.data)
      navigate(data.data.role === 'ADMIN' ? '/admin' : '/')
    } catch (err) {
      setError(err.response?.data?.message || 'Login gagal. Periksa email dan password.')
    } finally {
      setLoading(false)
    }
  }

  const inputCls =
    'w-full bg-[var(--bg-canvas)] border border-[var(--border-hairline)] hover:border-[var(--border-strong)] focus:border-[var(--color-iris-blue)] text-[var(--text-ink)] placeholder-[var(--text-fog)] rounded-[var(--radius-inputs)] px-4 py-3 text-[15px] focus:outline-none transition-colors'

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-ink)] flex flex-col">
      <header className="pm-container h-20 flex items-center justify-between">
        <Link to="/" className="hover:opacity-85 transition-opacity">
          <PrimaLogo size="md" />
        </Link>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label="Toggle theme"
            className="w-10 h-10 rounded-[var(--radius-pill)] bg-[var(--bg-card)] border border-[var(--border-hairline)] flex items-center justify-center text-[var(--text-ink)] cursor-pointer"
          >
            {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
          <Link
            to="/"
            className="text-[14px] font-medium text-[var(--text-graphite)] hover:text-[var(--text-ink)] transition-colors"
          >
            Beranda
          </Link>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center px-4 py-10">
        <Card padding="p-8 sm:p-10" className="w-full max-w-[440px] space-y-6">
          <div className="space-y-1.5">
            <h1 className="pm-heading">Selamat datang kembali</h1>
            <p className="text-[15px] text-[var(--text-graphite)]">
              Masuk untuk mengajukan lagu favoritmu di kampus.
            </p>
          </div>

          {error && (
            <div className="px-4 py-3 rounded-[var(--radius-cards-sm)] bg-[var(--status-danger-bg)] text-[var(--status-danger)] text-[14px]">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="login-email"
                className="text-[13px] font-medium text-[var(--text-ink)] block mb-1.5"
              >
                Alamat Email
              </label>
              <input
                id="login-email"
                type="email"
                required
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                placeholder="you@campus.ac.id"
                className={inputCls}
              />
            </div>

            <div>
              <label
                htmlFor="login-password"
                className="text-[13px] font-medium text-[var(--text-ink)] block mb-1.5"
              >
                Kata Sandi
              </label>
              <input
                id="login-password"
                type="password"
                required
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                placeholder="Masukkan kata sandi"
                className={inputCls}
              />
            </div>

            <div className="flex items-center justify-between text-[13px] pt-1">
              <label className="flex items-center gap-2 text-[var(--text-graphite)] cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="rounded border-[var(--border-hairline)] accent-[var(--color-iris-blue)]"
                />
                Ingat saya
              </label>
              <span className="text-[var(--color-iris-blue)]">Lupa kata sandi?</span>
            </div>

            <Button
              id="login-submit"
              type="submit"
              variant="primary"
              size="lg"
              disabled={loading}
              className="w-full mt-2"
            >
              {loading ? 'Memproses...' : 'Masuk'}
            </Button>
          </form>

          <div className="relative">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-[var(--border-hairline)]" />
            </div>
            <div className="relative flex justify-center text-[13px]">
              <span className="bg-[var(--bg-card)] px-3 text-[var(--text-fog)]">atau</span>
            </div>
          </div>

          <Button
            type="button"
            variant="secondary"
            size="lg"
            onClick={() => setError('Login Google belum diaktifkan di backend.')}
            className="w-full"
          >
            Lanjutkan dengan Google
          </Button>

          <p className="text-center text-[14px] text-[var(--text-graphite)]">
            Belum punya akun?{' '}
            <Link to="/register" className="text-[var(--color-iris-blue)] hover:underline">
              Daftar di sini
            </Link>
          </p>
        </Card>
      </main>
    </div>
  )
}
