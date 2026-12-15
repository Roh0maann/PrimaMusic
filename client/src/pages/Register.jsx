import { useState } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { Music2, ArrowLeft } from 'lucide-react'
import api from '../lib/api'
import { useAuth } from '../hooks/useSocket'
import Button from '../components/Button'
import Card from '../components/Card'

export default function Register() {
  const { login } = useAuth()
  const navigate = useNavigate()
  const [form, setForm] = useState({ name: '', email: '', student_id: '', password: '' })
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      const { data } = await api.post('/auth/register', form)
      login(data.data)
      navigate('/')
    } catch (err) {
      setError(err.response?.data?.message || 'Registrasi gagal.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-4">
      <div className="w-full max-w-md space-y-5">
        <Link
          to="/"
          className="pm-touch inline-flex items-center gap-1.5 text-sm text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          Kembali ke Halaman Publik
        </Link>

        <div className="flex flex-col items-center">
          <div className="w-16 h-16 rounded-[var(--radius-xl)] bg-gradient-to-br from-[var(--accent-primary)] to-[var(--accent-secondary)] flex items-center justify-center mb-4 shadow-lg">
            <Music2 className="w-8 h-8 text-white" />
          </div>
          <h1 className="text-2xl font-bold text-[var(--text-primary)]">PrimaMusic</h1>
          <p className="text-[var(--text-muted)] text-sm mt-1">
            Daftar Akun Mahasiswa (Kuota Lebih Besar)
          </p>
        </div>

        <Card padding="p-6 sm:p-8">
          <h2 className="text-xl font-semibold text-[var(--text-primary)] mb-5">
            Buat Akun Mahasiswa
          </h2>

          {error && (
            <div className="mb-4 px-4 py-3 rounded-[var(--radius-sm)] bg-[var(--status-danger-bg)] border border-[var(--status-danger)]/35 text-[var(--status-danger)] text-sm">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="text-xs text-[var(--text-muted)] block mb-1.5">Nama Lengkap</label>
              <input
                id="reg-name"
                type="text"
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="Nama Mahasiswa"
                className="pm-touch w-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--text-primary)] placeholder-[var(--text-muted)] rounded-[var(--radius-md)] px-4 py-2.5 text-sm focus:outline-none focus:border-[var(--accent-primary)]"
              />
            </div>
            <div>
              <label className="text-xs text-[var(--text-muted)] block mb-1.5">
                NIM (Nomor Induk Mahasiswa)
              </label>
              <input
                id="reg-nim"
                type="text"
                required
                value={form.student_id}
                onChange={(e) => setForm({ ...form, student_id: e.target.value })}
                placeholder="2401020100"
                className="pm-touch w-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--text-primary)] placeholder-[var(--text-muted)] rounded-[var(--radius-md)] px-4 py-2.5 text-sm focus:outline-none focus:border-[var(--accent-primary)]"
              />
            </div>
            <div>
              <label className="text-xs text-[var(--text-muted)] block mb-1.5">Email</label>
              <input
                id="reg-email"
                type="email"
                required
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                placeholder="you@campus.ac.id"
                className="pm-touch w-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--text-primary)] placeholder-[var(--text-muted)] rounded-[var(--radius-md)] px-4 py-2.5 text-sm focus:outline-none focus:border-[var(--accent-primary)]"
              />
            </div>
            <div>
              <label className="text-xs text-[var(--text-muted)] block mb-1.5">Password</label>
              <input
                id="reg-password"
                type="password"
                required
                minLength={6}
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                placeholder="Minimal 6 karakter"
                className="pm-touch w-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--text-primary)] placeholder-[var(--text-muted)] rounded-[var(--radius-md)] px-4 py-2.5 text-sm focus:outline-none focus:border-[var(--accent-primary)]"
              />
            </div>
            <Button id="reg-submit" type="submit" disabled={loading} className="w-full">
              {loading ? 'Mendaftar...' : 'Daftar Sekarang'}
            </Button>
          </form>

          <p className="mt-6 text-center text-sm text-[var(--text-muted)]">
            Sudah punya akun?{' '}
            <Link to="/login" className="text-[var(--accent-secondary)] font-medium hover:underline">
              Masuk di sini
            </Link>
          </p>
        </Card>
      </div>
    </div>
  )
}
