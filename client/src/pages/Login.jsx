import { useState } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { Music, ArrowLeft } from 'lucide-react'
import api from '../lib/api'
import { useAuth } from '../hooks/useSocket'

export default function Login() {
  const { login } = useAuth()
  const navigate = useNavigate()
  const [form, setForm] = useState({ email: '', password: '' })
  const [rememberMe, setRememberMe] = useState(false)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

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
          {/* Panel Kiri: Branding & Welcome Back */}
          <div className="bg-[#F8FAFC] p-10 flex flex-col justify-between border-b md:border-b-0 md:border-r border-slate-200">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-xl bg-[#0066FF] flex items-center justify-center text-white shadow-sm">
                <Music className="w-6 h-6" />
              </div>
              <span className="text-2xl font-bold text-[#0066FF] tracking-tight">
                PrimaMusic
              </span>
            </div>

            <div className="my-12">
              <h1 className="text-3xl font-bold text-slate-900">Welcome Back!</h1>
              <p className="text-slate-500 text-sm mt-2 leading-relaxed">
                Log in to continue your music journey and request your favorite songs.
              </p>
            </div>

            <div className="text-xs text-slate-400">
              Campus Music Request System
            </div>
          </div>

          {/* Panel Kanan: Form Login */}
          <div className="p-10">
            <h2 className="text-2xl font-bold text-slate-900">Login</h2>
            <p className="text-sm text-slate-500 mt-1 mb-6">
              Enter your account details to continue
            </p>

            {error && (
              <div className="mb-4 px-4 py-3 rounded-xl bg-red-50 border border-red-200 text-red-600 text-sm">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label htmlFor="login-email" className="text-xs font-semibold text-slate-700 block mb-1.5">
                  Email address
                </label>
                <input
                  id="login-email"
                  type="email"
                  required
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  placeholder="you@campus.ac.id"
                  className="w-full bg-white border border-slate-300 text-slate-900 placeholder-slate-400 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#0066FF]/20 focus:border-[#0066FF] transition-all"
                />
              </div>

              <div>
                <label htmlFor="login-password" className="text-xs font-semibold text-slate-700 block mb-1.5">
                  Password
                </label>
                <input
                  id="login-password"
                  type="password"
                  required
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                  placeholder="Enter your password"
                  className="w-full bg-white border border-slate-300 text-slate-900 placeholder-slate-400 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#0066FF]/20 focus:border-[#0066FF] transition-all"
                />
              </div>

              <div className="flex items-center justify-between text-xs pt-1">
                <label className="flex items-center gap-2 text-slate-600 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="rounded border-slate-300 text-[#0066FF] focus:ring-[#0066FF]"
                  />
                  Remember me
                </label>
                <span className="text-[#0066FF] hover:underline cursor-pointer font-medium">
                  Forgot password?
                </span>
              </div>

              <button
                id="login-submit"
                type="submit"
                disabled={loading}
                className="w-full bg-[#0066FF] hover:bg-blue-700 text-white font-semibold py-2.5 rounded-xl transition-all duration-200 shadow-sm disabled:opacity-60 disabled:cursor-not-allowed mt-2"
              >
                {loading ? 'Logging in...' : 'Log In'}
              </button>
            </form>

            {/* Divider "or" + Tombol Google */}
            <div className="relative my-6">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-slate-200" />
              </div>
              <div className="relative flex justify-center text-xs">
                <span className="bg-white px-3 text-slate-400">or</span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setError('Login Google belum diaktifkan di backend.')}
              className="w-full border border-slate-300 hover:bg-slate-50 text-slate-700 font-medium py-2.5 rounded-xl text-sm flex items-center justify-center gap-2.5 transition-colors"
            >
              <span className="font-bold text-[#0066FF]">G</span>
              Continue with Google
            </button>

            <div className="mt-6 text-center text-xs text-slate-500">
              Belum punya akun?{' '}
              <Link to="/register" className="text-[#0066FF] hover:underline font-semibold">
                Daftar di sini
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
