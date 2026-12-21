import { useState } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { Music, UserPlus, ArrowLeft } from 'lucide-react'
import api from '../lib/api'
import { useAuth } from '../hooks/useSocket'

export default function Register() {
  const { login } = useAuth()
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

  return (
    <div className="min-h-screen bg-[#F1F5F9] flex items-center justify-center p-4">
      <div className="w-full max-w-4xl space-y-4">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-sm text-slate-600 hover:text-slate-900 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          Kembali ke Halaman Publik
        </Link>

        <div className="w-full bg-white rounded-2xl shadow-sm border border-slate-200 grid grid-cols-1 md:grid-cols-2 overflow-hidden">
          {/* Panel Kiri: Branding & Create Account */}
          <div className="bg-[#F8FAFC] p-10 flex flex-col justify-between border-b md:border-b-0 md:border-r border-slate-200">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-xl bg-[#0066FF] flex items-center justify-center text-white shadow-sm">
                <Music className="w-6 h-6" />
              </div>
              <span className="text-2xl font-bold text-[#0066FF] tracking-tight">
                PrimaMusic
              </span>
            </div>

            <div className="my-10">
              <div className="w-14 h-14 rounded-2xl bg-blue-50 text-[#0066FF] flex items-center justify-center mb-5">
                <UserPlus className="w-7 h-7" />
              </div>
              <h1 className="text-3xl font-bold text-slate-900">Create Account</h1>
              <p className="text-slate-500 text-sm mt-2 leading-relaxed">
                Join us and start your music journey today! Request your favorite songs on campus.
              </p>
            </div>

            <div className="text-xs text-slate-400">
              Student Music Space • PrimaMusic
            </div>
          </div>

          {/* Panel Kanan: Form Register */}
          <div className="p-8 md:p-10">
            <h2 className="text-2xl font-bold text-slate-900">Register</h2>
            <p className="text-sm text-slate-500 mt-1 mb-5">
              Fill in your details to create an account
            </p>

            {error && (
              <div className="mb-4 px-4 py-3 rounded-xl bg-red-50 border border-red-200 text-red-600 text-sm">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-3.5">
              <div>
                <label htmlFor="reg-name" className="text-xs font-semibold text-slate-700 block mb-1">
                  Full Name
                </label>
                <input
                  id="reg-name"
                  type="text"
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="Nama lengkap"
                  className="w-full bg-white border border-slate-300 text-slate-900 placeholder-slate-400 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#0066FF]/20 focus:border-[#0066FF] transition-all"
                />
              </div>

              <div>
                <label htmlFor="reg-nim" className="text-xs font-semibold text-slate-700 block mb-1">
                  NIM (Nomor Induk Mahasiswa)
                </label>
                <input
                  id="reg-nim"
                  type="text"
                  required
                  value={form.student_id}
                  onChange={(e) => setForm({ ...form, student_id: e.target.value })}
                  placeholder="Misal: 2401020100"
                  className="w-full bg-white border border-slate-300 text-slate-900 placeholder-slate-400 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#0066FF]/20 focus:border-[#0066FF] transition-all"
                />
              </div>

              <div>
                <label htmlFor="reg-email" className="text-xs font-semibold text-slate-700 block mb-1">
                  Email Address
                </label>
                <input
                  id="reg-email"
                  type="email"
                  required
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  placeholder="you@campus.ac.id"
                  className="w-full bg-white border border-slate-300 text-slate-900 placeholder-slate-400 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#0066FF]/20 focus:border-[#0066FF] transition-all"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="reg-password" className="text-xs font-semibold text-slate-700 block mb-1">
                    Password
                  </label>
                  <input
                    id="reg-password"
                    type="password"
                    required
                    minLength={6}
                    value={form.password}
                    onChange={(e) => setForm({ ...form, password: e.target.value })}
                    placeholder="••••••••"
                    className="w-full bg-white border border-slate-300 text-slate-900 placeholder-slate-400 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#0066FF]/20 focus:border-[#0066FF] transition-all"
                  />
                </div>

                <div>
                  <label htmlFor="reg-confirm-password" className="text-xs font-semibold text-slate-700 block mb-1">
                    Confirm Password
                  </label>
                  <input
                    id="reg-confirm-password"
                    type="password"
                    required
                    minLength={6}
                    value={form.confirmPassword}
                    onChange={(e) => setForm({ ...form, confirmPassword: e.target.value })}
                    placeholder="••••••••"
                    className="w-full bg-white border border-slate-300 text-slate-900 placeholder-slate-400 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#0066FF]/20 focus:border-[#0066FF] transition-all"
                  />
                </div>
              </div>

              <button
                id="reg-submit"
                type="submit"
                disabled={loading}
                className="w-full bg-[#0066FF] hover:bg-blue-700 text-white font-semibold py-2.5 rounded-xl transition-all duration-200 shadow-sm disabled:opacity-60 disabled:cursor-not-allowed mt-2"
              >
                {loading ? 'Signing up...' : 'Sign Up'}
              </button>
            </form>

            {/* Divider "or" + Tombol Google */}
            <div className="relative my-5">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-slate-200" />
              </div>
              <div className="relative flex justify-center text-xs">
                <span className="bg-white px-3 text-slate-400">or</span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setError('Daftar dengan Google belum diaktifkan di backend.')}
              className="w-full border border-slate-300 hover:bg-slate-50 text-slate-700 font-medium py-2.5 rounded-xl text-sm flex items-center justify-center gap-2.5 transition-colors"
            >
              <span className="font-bold text-[#0066FF]">G</span>
              Sign up with Google
            </button>

            <div className="mt-5 text-center text-xs text-slate-500">
              Already have an account?{' '}
              <Link to="/login" className="text-[#0066FF] hover:underline font-semibold">
                Log In
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
