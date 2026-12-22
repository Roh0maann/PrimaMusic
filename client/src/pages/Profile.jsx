import { useState, useEffect, useCallback } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { Sun, Moon, User, KeyRound, CheckCircle2, LogOut } from 'lucide-react'
import api from '../lib/api'
import { useAuth, useTheme } from '../hooks/useSocket'
import { useQuota } from '../hooks/useQuota'
import Layout from '../components/Layout'
import Card from '../components/Card'
import Button from '../components/Button'
import EmptyState from '../components/EmptyState'

export default function Profile() {
  const { user, updateUser, logout } = useAuth()
  const { theme, setTheme } = useTheme()
  const { quota } = useQuota(user)
  const navigate = useNavigate()
  const location = useLocation()

  const [profile, setProfile] = useState(user || null)
  const [requests, setRequests] = useState([])
  const [loading, setLoading] = useState(true)

  const [profileForm, setProfileForm] = useState({
    name: user?.name || '',
    student_id: user?.student_id || '',
  })
  const [profileSaving, setProfileSaving] = useState(false)
  const [profileFeedback, setProfileFeedback] = useState({ type: '', text: '' })

  const [passwordForm, setPasswordForm] = useState({
    current_password: '',
    new_password: '',
    confirm_password: '',
  })
  const [passwordSaving, setPasswordSaving] = useState(false)
  const [passwordFeedback, setPasswordFeedback] = useState({ type: '', text: '' })

  const fetchProfileData = useCallback(async () => {
    setLoading(true)
    try {
      const reqs = [api.get('/requests/my').catch(() => ({ data: { data: [] } }))]
      if (user) {
        reqs.unshift(api.get('/auth/me').catch(() => ({ data: { data: user } })))
      }
      const results = await Promise.all(reqs)
      if (user) {
        const fetchedProfile = results[0]?.data?.data || user
        setProfile(fetchedProfile)
        setProfileForm({
          name: fetchedProfile.name || '',
          student_id: fetchedProfile.student_id || '',
        })
        setRequests(results[1]?.data?.data || [])
      } else {
        setProfile(null)
        setRequests(results[0]?.data?.data || [])
      }
    } finally {
      setLoading(false)
    }
  }, [user])

  useEffect(() => {
    fetchProfileData()
  }, [fetchProfileData])

  useEffect(() => {
    if (location.hash === '#pengaturan') {
      const el = document.getElementById('pengaturan')
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' })
      }
    }
  }, [location.hash, loading])

  const handleProfileSave = async (e) => {
    e.preventDefault()
    setProfileFeedback({ type: '', text: '' })
    setProfileSaving(true)
    try {
      const payload = {
        name: profileForm.name.trim(),
        ...(profile?.role === 'STUDENT' ? { student_id: profileForm.student_id.trim() } : {}),
      }
      const { data } = await api.patch('/auth/me', payload)
      const updated = data?.data
      if (updated) {
        setProfile(updated)
        updateUser(updated)
      }
      setProfileFeedback({ type: 'success', text: 'Profil berhasil diperbarui.' })
    } catch (err) {
      setProfileFeedback({
        type: 'error',
        text: err.response?.data?.message || 'Gagal memperbarui profil.',
      })
    } finally {
      setProfileSaving(false)
    }
  }

  const handlePasswordSave = async (e) => {
    e.preventDefault()
    setPasswordFeedback({ type: '', text: '' })

    if (passwordForm.new_password.length < 6) {
      setPasswordFeedback({ type: 'error', text: 'Kata sandi baru minimal 6 karakter.' })
      return
    }
    if (passwordForm.new_password !== passwordForm.confirm_password) {
      setPasswordFeedback({ type: 'error', text: 'Konfirmasi kata sandi baru tidak cocok.' })
      return
    }

    setPasswordSaving(true)
    try {
      await api.put('/auth/password', {
        current_password: passwordForm.current_password,
        new_password: passwordForm.new_password,
      })
      setPasswordForm({ current_password: '', new_password: '', confirm_password: '' })
      setPasswordFeedback({ type: 'success', text: 'Kata sandi berhasil diperbarui.' })
    } catch (err) {
      setPasswordFeedback({
        type: 'error',
        text: err.response?.data?.message || 'Gagal memperbarui kata sandi.',
      })
    } finally {
      setPasswordSaving(false)
    }
  }

  const handleLogout = async () => {
    await logout()
    navigate('/')
  }

  const playedCount = requests.filter((r) => r.status === 'PLAYED').length
  const activeCount = requests.filter((r) =>
    ['PENDING', 'NEEDS_REVIEW', 'APPROVED', 'QUEUED', 'PLAYING'].includes(r.status)
  ).length

  const initials = profile?.name
    ? profile.name
        .split(' ')
        .slice(0, 2)
        .map((n) => n[0]?.toUpperCase())
        .join('')
    : 'G'

  const inputCls =
    'w-full bg-[var(--bg-canvas)] border border-[var(--border-hairline)] hover:border-[var(--border-strong)] focus:border-[var(--color-iris-blue)] text-[var(--text-ink)] placeholder-[var(--text-fog)] rounded-[var(--radius-inputs)] px-4 py-3 text-[15px] focus:outline-none transition-colors disabled:opacity-60 disabled:cursor-not-allowed'

  return (
    <Layout>
      <div className="max-w-4xl mx-auto space-y-8">
        <div className="space-y-2">
          <h1 className="pm-heading-lg">Profil & Pengaturan Akun</h1>
          <p className="text-[16px] text-[var(--text-graphite)]">
            Kelola informasi profil, ubah kata sandi, pantau kuota, dan atur tema tampilan.
          </p>
        </div>

        {loading ? (
          <Card>
            <EmptyState variant="loading" title="Memuat profil..." />
          </Card>
        ) : profile ? (
          <>
            {/* User Identity Card */}
            <Card
              padding="p-6 sm:p-10"
              className="flex flex-col sm:flex-row sm:items-center justify-between gap-6"
            >
              <div className="flex items-center gap-5">
                <div className="w-16 h-16 rounded-full bg-[var(--color-powder-blue)] text-[var(--text-ink)] text-[22px] font-medium flex items-center justify-center flex-shrink-0">
                  {initials}
                </div>
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="pm-heading truncate">{profile.name}</h2>
                    <span className="px-3 py-0.5 rounded-[var(--radius-tags)] bg-[var(--color-lavender-wash)] text-[var(--text-ink)] text-[12px] font-medium">
                      {profile.role}
                    </span>
                  </div>
                  <p className="text-[15px] text-[var(--text-graphite)] truncate">
                    {profile.email}
                  </p>
                  {profile.student_id && (
                    <p className="text-[13px] text-[var(--text-fog)]">
                      NIM: {profile.student_id}
                    </p>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 flex-shrink-0">
                <Link to="/my-requests">
                  <Button variant="secondary" size="sm">
                    Riwayat Request
                  </Button>
                </Link>
                <Button variant="secondary" size="sm" onClick={handleLogout}>
                  <LogOut className="w-4 h-4" />
                  Keluar
                </Button>
              </div>
            </Card>

            {/* Pastel Stats Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
              <div
                className="rounded-[var(--radius-cards)] p-7 space-y-1.5"
                style={{ backgroundColor: 'var(--color-powder-blue)' }}
              >
                <p className="text-[13px] text-[var(--text-graphite)]">Sisa Kuota Hari Ini</p>
                <p className="pm-heading-lg text-[var(--text-ink)]">
                  {quota ? `${quota.remaining}/${quota.limit}` : '—'}
                </p>
              </div>

              <div
                className="rounded-[var(--radius-cards)] p-7 space-y-1.5"
                style={{ backgroundColor: 'var(--color-mint-wash)' }}
              >
                <p className="text-[13px] text-[var(--text-graphite)]">Lagu Selesai Diputar</p>
                <p className="pm-heading-lg text-[var(--text-ink)]">{playedCount}</p>
              </div>

              <div
                className="rounded-[var(--radius-cards)] p-7 space-y-1.5"
                style={{ backgroundColor: 'var(--color-lavender-wash)' }}
              >
                <p className="text-[13px] text-[var(--text-graphite)]">Sedang Diproses</p>
                <p className="pm-heading-lg text-[var(--text-ink)]">{activeCount}</p>
              </div>
            </div>

            {/* Edit Profile & Reset Password */}
            <div id="pengaturan" className="grid grid-cols-1 lg:grid-cols-2 gap-6 scroll-mt-24">
              {/* Edit Profile Form */}
              <Card padding="p-6 sm:p-8" className="space-y-5">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-[var(--color-powder-blue)] flex items-center justify-center text-[var(--text-ink)]">
                    <User className="w-4 h-4" />
                  </div>
                  <div>
                    <h2 className="pm-subheading">Informasi Profil</h2>
                    <p className="text-[13px] text-[var(--text-graphite)]">
                      Perbarui nama tampilan{profile.role === 'STUDENT' ? ' atau NIM' : ''} Anda.
                    </p>
                  </div>
                </div>

                {profileFeedback.text && (
                  <div
                    className={`px-4 py-3 rounded-[var(--radius-cards-sm)] text-[14px] flex items-center gap-2 ${
                      profileFeedback.type === 'error'
                        ? 'bg-[var(--status-danger-bg)] text-[var(--status-danger)]'
                        : 'bg-[var(--color-mint-wash)] text-[var(--text-ink)]'
                    }`}
                  >
                    {profileFeedback.type === 'success' && <CheckCircle2 className="w-4 h-4 flex-shrink-0" />}
                    <span>{profileFeedback.text}</span>
                  </div>
                )}

                <form onSubmit={handleProfileSave} className="space-y-4">
                  <div>
                    <label
                      htmlFor="profile-name"
                      className="text-[13px] font-medium text-[var(--text-ink)] block mb-1.5"
                    >
                      Nama Lengkap
                    </label>
                    <input
                      id="profile-name"
                      type="text"
                      required
                      minLength={2}
                      value={profileForm.name}
                      onChange={(e) => setProfileForm({ ...profileForm, name: e.target.value })}
                      className={inputCls}
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="profile-email"
                      className="text-[13px] font-medium text-[var(--text-ink)] block mb-1.5"
                    >
                      Email
                    </label>
                    <input
                      id="profile-email"
                      type="email"
                      value={profile.email || ''}
                      disabled
                      className={inputCls}
                    />
                  </div>

                  {profile.role === 'STUDENT' && (
                    <div>
                      <label
                        htmlFor="profile-nim"
                        className="text-[13px] font-medium text-[var(--text-ink)] block mb-1.5"
                      >
                        NIM (Nomor Induk Mahasiswa)
                      </label>
                      <input
                        id="profile-nim"
                        type="text"
                        required
                        minLength={3}
                        value={profileForm.student_id}
                        onChange={(e) =>
                          setProfileForm({ ...profileForm, student_id: e.target.value })
                        }
                        className={inputCls}
                      />
                    </div>
                  )}

                  <div className="pt-1">
                    <Button type="submit" variant="primary" size="md" loading={profileSaving}>
                      Simpan Perubahan
                    </Button>
                  </div>
                </form>
              </Card>

              {/* Reset / Change Password Form */}
              <Card padding="p-6 sm:p-8" className="space-y-5">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-[var(--color-lavender-wash)] flex items-center justify-center text-[var(--text-ink)]">
                    <KeyRound className="w-4 h-4" />
                  </div>
                  <div>
                    <h2 className="pm-subheading">Ubah Kata Sandi</h2>
                    <p className="text-[13px] text-[var(--text-graphite)]">
                      Gunakan kata sandi minimal 6 karakter demi keamanan akun.
                    </p>
                  </div>
                </div>

                {passwordFeedback.text && (
                  <div
                    className={`px-4 py-3 rounded-[var(--radius-cards-sm)] text-[14px] flex items-center gap-2 ${
                      passwordFeedback.type === 'error'
                        ? 'bg-[var(--status-danger-bg)] text-[var(--status-danger)]'
                        : 'bg-[var(--color-mint-wash)] text-[var(--text-ink)]'
                    }`}
                  >
                    {passwordFeedback.type === 'success' && <CheckCircle2 className="w-4 h-4 flex-shrink-0" />}
                    <span>{passwordFeedback.text}</span>
                  </div>
                )}

                <form onSubmit={handlePasswordSave} className="space-y-4">
                  <div>
                    <label
                      htmlFor="pw-current"
                      className="text-[13px] font-medium text-[var(--text-ink)] block mb-1.5"
                    >
                      Kata Sandi Saat Ini
                    </label>
                    <input
                      id="pw-current"
                      type="password"
                      required
                      value={passwordForm.current_password}
                      onChange={(e) =>
                        setPasswordForm({ ...passwordForm, current_password: e.target.value })
                      }
                      placeholder="Masukkan kata sandi saat ini"
                      className={inputCls}
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="pw-new"
                      className="text-[13px] font-medium text-[var(--text-ink)] block mb-1.5"
                    >
                      Kata Sandi Baru
                    </label>
                    <input
                      id="pw-new"
                      type="password"
                      required
                      minLength={6}
                      value={passwordForm.new_password}
                      onChange={(e) =>
                        setPasswordForm({ ...passwordForm, new_password: e.target.value })
                      }
                      placeholder="Minimal 6 karakter"
                      className={inputCls}
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="pw-confirm"
                      className="text-[13px] font-medium text-[var(--text-ink)] block mb-1.5"
                    >
                      Konfirmasi Kata Sandi Baru
                    </label>
                    <input
                      id="pw-confirm"
                      type="password"
                      required
                      minLength={6}
                      value={passwordForm.confirm_password}
                      onChange={(e) =>
                        setPasswordForm({ ...passwordForm, confirm_password: e.target.value })
                      }
                      placeholder="Ulangi kata sandi baru"
                      className={inputCls}
                    />
                  </div>

                  <div className="pt-1">
                    <Button type="submit" variant="primary" size="md" loading={passwordSaving}>
                      Perbarui Kata Sandi
                    </Button>
                  </div>
                </form>
              </Card>
            </div>
          </>
        ) : (
          /* Guest Profile Card */
          <Card padding="p-6 sm:p-10" className="space-y-6">
            <div className="flex items-center gap-4">
              <div className="w-14 h-14 rounded-full bg-[var(--color-solar-wash)] text-[var(--text-ink)] text-[20px] font-medium flex items-center justify-center flex-shrink-0">
                G
              </div>
              <div>
                <h2 className="pm-heading">Mode Guest</h2>
                <p className="text-[15px] text-[var(--text-graphite)]">
                  Anda menggunakan sesi tamu. Masuk dengan akun Mahasiswa untuk menyimpan riwayat dan mendapat kuota lebih besar.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <Link to="/login">
                <Button variant="secondary" size="md">
                  Masuk
                </Button>
              </Link>
              <Link to="/register">
                <Button variant="primary" size="md">
                  Daftar Akun Mahasiswa
                </Button>
              </Link>
            </div>
          </Card>
        )}

        {/* Theme Mode Preference Card */}
        <Card
          padding="p-6 sm:p-8"
          className="flex flex-col sm:flex-row sm:items-center justify-between gap-4"
        >
          <div className="space-y-1">
            <h2 className="pm-subheading">Mode Tampilan</h2>
            <p className="text-[14px] text-[var(--text-graphite)]">
              Pilih tampilan siang (Daylight) atau malam (Midnight) sesuai kenyamanan mata.
            </p>
          </div>
          <div className="flex items-center gap-2 flex-shrink-0">
            <Button
              variant={theme === 'light' ? 'primary' : 'secondary'}
              size="sm"
              onClick={() => setTheme('light')}
            >
              <Sun className="w-4 h-4" />
              Terang
            </Button>
            <Button
              variant={theme === 'dark' ? 'primary' : 'secondary'}
              size="sm"
              onClick={() => setTheme('dark')}
            >
              <Moon className="w-4 h-4" />
              Gelap
            </Button>
          </div>
        </Card>
      </div>
    </Layout>
  )
}
