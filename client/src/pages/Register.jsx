import { useState } from 'react'
import { useNavigate, Link, Navigate } from 'react-router-dom'
import { Sun, Moon } from 'lucide-react'
import api from '../lib/api'
import { useAuth, useTheme } from '../hooks/useSocket'
import PrimaLogo from '../components/PrimaLogo'
import Button from '../components/Button'
import Card from '../components/Card'

export default function Register() {
  const { user, login } = useAuth()
  const { theme, toggleTheme } = useTheme()
  const navigate = useNavigate()
  const [form, setForm] = useState({
    name: '',
    student_id: '',
    email: '',
    password: '',
    confirmPassword: '',
  })
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  if (user) {
    return <Navigate to={user.role === 'ADMIN' ? '/admin' : '/'} replace />
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')

    if (form.password !== form.confirmPassword) {
      setError('Konfirmasi kata sandi tidak cocok.')
      return
    }

    setLoading(true)
    try {
      const { confirmPassword: _, ...payload } = form
      const { data } = await api.post('/auth/register', payload)
      login(data.data)
      navigate('/')
    } catch (err) {
      setError(err.response?.data?.message || 'Registrasi gagal.')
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
        <Card padding="p-8 sm:p-10" className="w-full max-w-[480px] space-y-6">
          <div className="space-y-1.5">
            <h1 className="pm-heading">Buat akun Mahasiswa</h1>
            <p className="text-[15px] text-[var(--text-graphite)]">
              Dapatkan kuota request harian lebih besar di speaker kampus.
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
                htmlFor="reg-name"
                className="text-[13px] font-medium text-[var(--text-ink)] block mb-1.5"
              >
                Nama Lengkap
              </label>
              <input
                id="reg-name"
                type="text"
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="Nama lengkap"
                className={inputCls}
              />
            </div>

            <div>
              <label
                htmlFor="reg-nim"
                className="text-[13px] font-medium text-[var(--text-ink)] block mb-1.5"
              >
                NIM (Nomor Induk Mahasiswa)
              </label>
              <input
                id="reg-nim"
                type="text"
                required
                value={form.student_id}
                onChange={(e) => setForm({ ...form, student_id: e.target.value })}
                placeholder="Misal: 2401020100"
                className={inputCls}
              />
            </div>

            <div>
              <label
                htmlFor="reg-email"
                className="text-[13px] font-medium text-[var(--text-ink)] block mb-1.5"
              >
                Alamat Email
              </label>
              <input
                id="reg-email"
                type="email"
                required
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                placeholder="you@campus.ac.id"
                className={inputCls}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="reg-password"
                  className="text-[13px] font-medium text-[var(--text-ink)] block mb-1.5"
                >
                  Kata Sandi
                </label>
                <input
                  id="reg-password"
                  type="password"
                  required
                  minLength={6}
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                  placeholder="Min. 6 karakter"
                  className={inputCls}
                />
              </div>

              <div>
                <label
                  htmlFor="reg-confirm-password"
                  className="text-[13px] font-medium text-[var(--text-ink)] block mb-1.5"
                >
                  Konfirmasi
                </label>
                <input
                  id="reg-confirm-password"
                  type="password"
                  required
                  minLength={6}
                  value={form.confirmPassword}
                  onChange={(e) => setForm({ ...form, confirmPassword: e.target.value })}
                  placeholder="Ulangi sandi"
                  className={inputCls}
                />
              </div>
            </div>

            <Button
              id="reg-submit"
              type="submit"
              variant="primary"
              size="lg"
              disabled={loading}
              className="w-full mt-2"
            >
              {loading ? 'Mendaftar...' : 'Daftar'}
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
            onClick={() => setError('Daftar dengan Google belum diaktifkan di backend.')}
            className="w-full"
          >
            Daftar dengan Google
          </Button>

          <p className="text-center text-[14px] text-[var(--text-graphite)]">
            Sudah punya akun?{' '}
            <Link to="/login" className="text-[var(--color-iris-blue)] hover:underline">
              Masuk di sini
            </Link>
          </p>
        </Card>
      </main>
    </div>
  )
}
