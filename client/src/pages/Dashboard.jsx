import { useState, useEffect, useCallback } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  Search,
  Music2,
  ListMusic,
  Clock,
  CheckCircle2,
  ArrowRight,
  Shield,
  Sparkles,
  TrendingUp,
} from 'lucide-react'
import api from '../lib/api'
import { useAuth, useSocket } from '../hooks/useSocket'
import { useQuota } from '../hooks/useQuota'
import Layout from '../components/Layout'
import Card from '../components/Card'
import Button from '../components/Button'
import NowPlaying from '../components/NowPlaying'
import Toast from '../components/Toast'
import { formatDurationSeconds } from '../lib/format'

const QUICK_MOODS = [
  { label: 'Lo-fi Study', query: 'lofi hip hop study beats', bg: 'var(--color-lavender-wash)' },
  { label: 'Acoustic Indie', query: 'indie indonesia akustik', bg: 'var(--color-mint-wash)' },
  { label: 'Pop Indonesia', query: 'lagu pop indonesia hits', bg: 'var(--color-powder-blue)' },
  { label: 'Jazz Santai', query: 'jazz instrumental coffee', bg: 'var(--color-solar-wash)' },
]

const STATUS_LABEL = {
  PENDING: { text: 'Menunggu', cls: 'bg-[var(--color-solar-wash)] text-[var(--text-ink)]' },
  NEEDS_REVIEW: { text: 'Review', cls: 'bg-[var(--color-peach-wash)] text-[var(--text-ink)]' },
  APPROVED: { text: 'Disetujui', cls: 'bg-[var(--color-mint-wash)] text-[var(--text-ink)]' },
  QUEUED: { text: 'Antrean', cls: 'bg-[var(--color-powder-blue)] text-[var(--text-ink)]' },
  PLAYING: { text: 'Diputar', cls: 'bg-[var(--cta-bg)] text-[var(--cta-text)]' },
  PLAYED: { text: 'Selesai', cls: 'bg-[var(--bg-subtle)] text-[var(--text-fog)]' },
  REJECTED: { text: 'Ditolak', cls: 'bg-[var(--status-danger-bg)] text-[var(--status-danger)]' },
  SKIPPED: { text: 'Diskip', cls: 'bg-[var(--bg-subtle)] text-[var(--text-fog)]' },
  CANCELLED: { text: 'Batal', cls: 'bg-[var(--bg-subtle)] text-[var(--text-fog)]' },
}

export default function Dashboard() {
  const { user } = useAuth()
  const { playerState, queue, notifications, dismissNotification } = useSocket()
  const { quota } = useQuota(user)
  const navigate = useNavigate()

  const [quickQuery, setQuickQuery] = useState('')
  const [myRequests, setMyRequests] = useState([])
  const [recommendations, setRecommendations] = useState([])
  const [loadingReqs, setLoadingReqs] = useState(true)

  const fetchMyRequests = useCallback(async () => {
    try {
      const { data } = await api.get('/requests/my')
      setMyRequests(data?.data || [])
    } catch {
      setMyRequests([])
    } finally {
      setLoadingReqs(false)
    }
  }, [])

  useEffect(() => {
    fetchMyRequests()
    api
      .get('/music/recommendations?limit=4')
      .then(({ data }) => setRecommendations(data?.data || []))
      .catch(() => setRecommendations([]))
  }, [fetchMyRequests])

  useEffect(() => {
    if (notifications.length > 0) {
      fetchMyRequests()
    }
  }, [notifications.length, fetchMyRequests])

  const handleQuickSearch = (e) => {
    e.preventDefault()
    const clean = quickQuery.trim()
    navigate(clean ? `/request?q=${encodeURIComponent(clean)}` : '/request')
  }

  const firstName = user?.name?.split(' ')[0] || 'Mahasiswa'
  const activeRequests = myRequests.filter((r) =>
    ['PENDING', 'NEEDS_REVIEW', 'APPROVED', 'QUEUED', 'PLAYING'].includes(r.status)
  )
  const playedRequests = myRequests.filter((r) => r.status === 'PLAYED')
  const recentRequests = myRequests.slice(0, 4)
  const upcomingQueue = queue.slice(0, 5)
  const isLive =
    playerState?.track && (playerState?.status === 'PLAYING' || playerState?.status === 'PAUSED')

  return (
    <Layout>
      <div className="space-y-6 sm:space-y-10">
        {/* Welcome Header */}
        <section className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-[var(--radius-tags)] bg-[var(--color-powder-blue)] text-[var(--text-ink)] text-[12px] font-medium">
                <Sparkles className="w-3.5 h-3.5 text-[var(--color-iris-blue)]" />
                {user?.role === 'ADMIN' ? 'Admin Kampus' : 'Akun Mahasiswa'}
              </span>
              {user?.student_id && (
                <span className="px-3 py-1 rounded-[var(--radius-tags)] bg-[var(--bg-card)] border border-[var(--border-hairline)] text-[var(--text-graphite)] text-[12px] font-medium">
                  NIM {user.student_id}
                </span>
              )}
            </div>
            <h1 className="pm-heading-lg">Halo, {firstName}</h1>
            <p className="text-[16px] text-[var(--text-graphite)]">
              Siap memutar lagu favoritmu hari ini? Pantau kuota, antrean kampus, dan request
              terbarumu di sini.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 flex-shrink-0">
            {user?.role === 'ADMIN' && (
              <Link to="/admin">
                <Button variant="secondary" size="md">
                  <Shield className="w-4 h-4 mr-1.5 inline" />
                  Panel Admin
                </Button>
              </Link>
            )}
            <Link to="/request">
              <Button variant="primary" size="md">
                <Music2 className="w-4 h-4 mr-1.5 inline" />
                Ajukan Lagu
              </Button>
            </Link>
          </div>
        </section>

        <Toast notifications={notifications} onDismiss={dismissNotification} />

        {/* Summary Metrics Row */}
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
          <Card padding="p-5 sm:p-6" className="space-y-1.5">
            <div className="flex items-center justify-between text-[var(--text-graphite)]">
              <span className="text-[13px] font-medium">Sisa Kuota Hari Ini</span>
              <Sparkles className="w-4 h-4 text-[var(--color-iris-blue)]" />
            </div>
            <p className="text-[26px] font-semibold tracking-tight text-[var(--text-ink)]">
              {quota ? `${quota.remaining} / ${quota.limit}` : '—'}
            </p>
            <p className="text-[12px] text-[var(--text-fog)]">
              {quota?.cooldown_remaining_seconds > 0
                ? `Cooldown ${Math.ceil(quota.cooldown_remaining_seconds / 60)} menit`
                : quota?.request_open === false
                  ? 'Request ditutup sementara'
                  : 'Siap mengajukan lagu'}
            </p>
          </Card>

          <Card padding="p-5 sm:p-6" className="space-y-1.5">
            <div className="flex items-center justify-between text-[var(--text-graphite)]">
              <span className="text-[13px] font-medium">Request Aktif</span>
              <Clock className="w-4 h-4 text-[var(--color-iris-blue)]" />
            </div>
            <p className="text-[26px] font-semibold tracking-tight text-[var(--text-ink)]">
              {loadingReqs ? '—' : activeRequests.length}
            </p>
            <p className="text-[12px] text-[var(--text-fog)]">Menunggu atau dalam antrean</p>
          </Card>

          <Card padding="p-5 sm:p-6" className="space-y-1.5">
            <div className="flex items-center justify-between text-[var(--text-graphite)]">
              <span className="text-[13px] font-medium">Lagu Diputar</span>
              <CheckCircle2 className="w-4 h-4 text-[var(--color-iris-blue)]" />
            </div>
            <p className="text-[26px] font-semibold tracking-tight text-[var(--text-ink)]">
              {loadingReqs ? '—' : playedRequests.length}
            </p>
            <p className="text-[12px] text-[var(--text-fog)]">Total request selesai diputar</p>
          </Card>

          <Card padding="p-5 sm:p-6" className="space-y-1.5">
            <div className="flex items-center justify-between text-[var(--text-graphite)]">
              <span className="text-[13px] font-medium">Antrean Kampus</span>
              <ListMusic className="w-4 h-4 text-[var(--color-iris-blue)]" />
            </div>
            <p className="text-[26px] font-semibold tracking-tight text-[var(--text-ink)]">
              {queue.length}
            </p>
            <p className="text-[12px] text-[var(--text-fog)]">Lagu menunggu giliran</p>
          </Card>
        </section>

        {/* Quick Search & Mood Bar */}
        <Card padding="p-6 sm:p-8" className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <h2 className="pm-subheading">Cari Lagu Cepat</h2>
            <span className="text-[13px] text-[var(--text-graphite)]">
              Langsung cari judul atau artis di YouTube
            </span>
          </div>

          <form onSubmit={handleQuickSearch} className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-[var(--text-fog)] absolute left-4 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={quickQuery}
                onChange={(e) => setQuickQuery(e.target.value)}
                placeholder="Ketik judul lagu, artis, atau mood..."
                className="w-full bg-[var(--bg-canvas)] border border-[var(--border-hairline)] hover:border-[var(--border-strong)] focus:border-[var(--color-iris-blue)] text-[var(--text-ink)] placeholder-[var(--text-fog)] rounded-[var(--radius-inputs)] pl-11 pr-4 py-3 text-[15px] focus:outline-none transition-colors"
              />
            </div>
            <Button type="submit" variant="primary" size="md">
              Cari Lagu
            </Button>
          </form>

          <div className="flex flex-wrap items-center gap-2 pt-1">
            <span className="text-[13px] text-[var(--text-fog)] mr-1">Mood cepat:</span>
            {QUICK_MOODS.map((m) => (
              <Link
                key={m.label}
                to={`/request?q=${encodeURIComponent(m.query)}`}
                style={{ backgroundColor: m.bg }}
                className="px-3.5 py-1 rounded-[var(--radius-tags)] text-[13px] font-medium text-[var(--text-ink)] hover:opacity-85 transition-opacity"
              >
                {m.label}
              </Link>
            ))}
          </div>
        </Card>

        {/* Live Now Playing */}
        {isLive ? (
          <NowPlaying playerState={playerState} />
        ) : (
          <Card padding="p-6 sm:p-8" className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <span className="inline-block px-3 py-0.5 rounded-[var(--radius-tags)] bg-[var(--bg-subtle)] text-[var(--text-graphite)] text-[12px] font-medium">
                Player Sedang Idle
              </span>
              <h3 className="pm-subheading">Belum ada lagu yang sedang diputar</h3>
              <p className="text-[14px] text-[var(--text-graphite)]">
                Jadilah yang pertama mengisi suasana speaker kampus hari ini.
              </p>
            </div>
            <Link to="/request" className="flex-shrink-0">
              <Button variant="primary" size="md">
                Request Lagu Pertama
              </Button>
            </Link>
          </Card>
        )}

        {/* Two-Column Workspace: Campus Queue & My Recent Requests */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Upcoming Queue */}
          <Card padding="p-6 sm:p-8" className="lg:col-span-7 space-y-5">
            <div className="flex items-center justify-between gap-3">
              <div className="space-y-0.5">
                <h2 className="pm-subheading">Antrean Kampus Berikutnya</h2>
                <p className="text-[13px] text-[var(--text-graphite)]">
                  Urutan lagu yang akan diputar selanjutnya
                </p>
              </div>
              <Link
                to="/request"
                className="inline-flex items-center gap-1 text-[13px] font-medium text-[var(--color-iris-blue)] hover:underline"
              >
                Kelola / Tambah
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            {upcomingQueue.length === 0 ? (
              <div className="py-8 text-center space-y-2 rounded-[var(--radius-cards-sm)] bg-[var(--bg-subtle)]">
                <p className="text-[15px] font-medium text-[var(--text-ink)]">Antrean masih kosong</p>
                <p className="text-[13px] text-[var(--text-graphite)]">
                  Ajukan lagu sekarang untuk masuk daftar putar berikutnya.
                </p>
              </div>
            ) : (
              <ul className="divide-y divide-[var(--border-hairline)]">
                {upcomingQueue.map((item, idx) => {
                  const requesterName =
                    item.request_id?.user_id?.name || (item.request_id?.guest_id ? 'Guest' : 'Admin')
                  return (
                    <li key={item._id} className="py-3.5 flex items-center gap-3.5">
                      <span className="w-7 h-7 rounded-full bg-[var(--bg-subtle)] text-[var(--text-graphite)] text-[12px] font-semibold flex items-center justify-center flex-shrink-0">
                        {idx + 1}
                      </span>
                      {item.track_id?.thumbnail && (
                        <img
                          src={item.track_id.thumbnail}
                          alt={item.track_id.title}
                          className="w-11 h-11 rounded-xl object-cover flex-shrink-0"
                        />
                      )}
                      <div className="flex-1 min-w-0">
                        <p className="text-[14px] font-medium text-[var(--text-ink)] truncate">
                          {item.track_id?.title}
                        </p>
                        <p className="text-[12px] text-[var(--text-graphite)] truncate">
                          {item.track_id?.channel} ·{' '}
                          <span className="text-[var(--color-sky-blue)] font-medium">
                            Diminta oleh {requesterName}
                          </span>
                        </p>
                      </div>
                      {item.track_id?.duration > 0 && (
                        <span className="text-[12px] font-mono text-[var(--text-fog)] flex-shrink-0">
                          {formatDurationSeconds(item.track_id.duration)}
                        </span>
                      )}
                    </li>
                  )
                })}
              </ul>
            )}
          </Card>

          {/* My Recent Requests */}
          <Card padding="p-6 sm:p-8" className="lg:col-span-5 space-y-5">
            <div className="flex items-center justify-between gap-3">
              <div className="space-y-0.5">
                <h2 className="pm-subheading">Request Terakhir Saya</h2>
                <p className="text-[13px] text-[var(--text-graphite)]">
                  Status pengajuan lagu Anda
                </p>
              </div>
              <Link
                to="/my-requests"
                className="inline-flex items-center gap-1 text-[13px] font-medium text-[var(--color-iris-blue)] hover:underline"
              >
                Semua
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            {loadingReqs ? (
              <p className="text-[14px] text-[var(--text-fog)] py-6 text-center">
                Memuat riwayat...
              </p>
            ) : recentRequests.length === 0 ? (
              <div className="py-8 text-center space-y-3 rounded-[var(--radius-cards-sm)] bg-[var(--bg-subtle)] px-4">
                <p className="text-[15px] font-medium text-[var(--text-ink)]">
                  Belum ada riwayat request
                </p>
                <p className="text-[13px] text-[var(--text-graphite)]">
                  Lagu yang Anda ajukan akan tampil di sini.
                </p>
                <Link to="/request" className="inline-block">
                  <Button variant="secondary" size="sm">
                    Ajukan Lagu
                  </Button>
                </Link>
              </div>
            ) : (
              <ul className="divide-y divide-[var(--border-hairline)]">
                {recentRequests.map((req) => {
                  const badge = STATUS_LABEL[req.status] || {
                    text: req.status,
                    cls: 'bg-[var(--bg-subtle)] text-[var(--text-graphite)]',
                  }
                  return (
                    <li key={req.id} className="py-3.5 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-[14px] font-medium text-[var(--text-ink)] truncate">
                          {req.title}
                        </p>
                        <p className="text-[12px] text-[var(--text-graphite)] truncate">
                          {req.channel}
                        </p>
                      </div>
                      <span
                        className={`px-2.5 py-0.5 rounded-[var(--radius-tags)] text-[11px] font-medium flex-shrink-0 ${badge.cls}`}
                      >
                        {badge.text}
                      </span>
                    </li>
                  )
                })}
              </ul>
            )}
          </Card>
        </section>

        {/* Frequently Played Recommendations */}
        {recommendations.length > 0 && (
          <Card padding="p-6 sm:p-8" className="space-y-5">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <TrendingUp className="w-5 h-5 text-[var(--color-iris-blue)]" />
                <div>
                  <h2 className="pm-subheading">Sering Diputar di Kampus</h2>
                  <p className="text-[13px] text-[var(--text-graphite)]">
                    Lagu terpopuler berdasarkan riwayat pemutaran kampus
                  </p>
                </div>
              </div>
              <Link
                to="/request"
                className="inline-flex items-center gap-1 text-[13px] font-medium text-[var(--color-iris-blue)] hover:underline"
              >
                Ajukan
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {recommendations.map((track) => (
                <Link
                  key={track.video_id}
                  to={`/request?q=${encodeURIComponent(track.title)}`}
                  className="p-4 rounded-[var(--radius-cards-sm)] bg-[var(--bg-subtle)] hover:bg-[var(--bg-hover)] transition-colors flex flex-col gap-3"
                >
                  <div className="flex items-center gap-3">
                    {track.thumbnail ? (
                      <img
                        src={track.thumbnail}
                        alt={track.title}
                        className="w-12 h-12 rounded-xl object-cover flex-shrink-0"
                      />
                    ) : (
                      <div className="w-12 h-12 rounded-xl bg-[var(--color-powder-blue)] flex items-center justify-center flex-shrink-0">
                        <Music2 className="w-5 h-5 text-[var(--color-iris-blue)]" />
                      </div>
                    )}
                    <span className="px-2.5 py-0.5 rounded-[var(--radius-tags)] bg-[var(--color-powder-blue)] text-[var(--text-ink)] text-[11px] font-medium">
                      Diputar {track.play_count}×
                    </span>
                  </div>
                  <div className="min-w-0">
                    <p className="text-[14px] font-medium text-[var(--text-ink)] pm-line-clamp-2 leading-snug">
                      {track.title}
                    </p>
                    <p className="text-[12px] text-[var(--text-graphite)] truncate mt-0.5">
                      {track.channel}
                    </p>
                  </div>
                </Link>
              ))}
            </div>
          </Card>
        )}
      </div>
    </Layout>
  )
}
