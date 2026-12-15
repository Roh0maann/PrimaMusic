import { useState, useEffect, useCallback } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { useSocket } from '../context/SocketContext'
import api from '../services/api'
import {
  Music2,
  LogOut,
  PlaySquare,
  CheckCircle,
  XCircle,
  Trash2,
  ArrowUp,
  ArrowDown,
  Zap,
  Search,
  Plus,
  Settings,
  ShieldBan,
  ListVideo,
  History,
  FileText,
  Play,
  Pause,
  SkipForward,
  RotateCw,
  Home,
} from 'lucide-react'

const DAYS = ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN']

function formatDurationSeconds(sec) {
  const s = Math.max(0, Math.floor(sec || 0))
  return `${Math.floor(s / 60)}:${(s % 60).toString().padStart(2, '0')}`
}

export default function AdminDashboardPage() {
  const { user, logout } = useAuth()
  const { playerState, queue, adminSignal, refreshPublicState } = useSocket()
  const navigate = useNavigate()

  const [tab, setTab] = useState('queue') // 'queue' | 'settings' | 'blacklists' | 'playlist' | 'history'
  const [banner, setBanner] = useState({ type: '', text: '' })

  // Moderation + Manual Add
  const [pendingRequests, setPendingRequests] = useState([])
  const [rejectReasons, setRejectReasons] = useState({})
  const [manualQuery, setManualQuery] = useState('')
  const [manualResults, setManualResults] = useState([])
  const [searchingManual, setSearchingManual] = useState(false)
  const [dragIdx, setDragIdx] = useState(null)

  // Settings
  const [settings, setSettings] = useState(null)

  // Blacklists
  const [blacklists, setBlacklists] = useState([])
  const [blForm, setBlForm] = useState({ type: 'VIDEO', reference_id: '', name: '', reason: '' })

  // Campus Playlist
  const [playlist, setPlaylist] = useState([])
  const [plQuery, setPlQuery] = useState('')
  const [plResults, setPlResults] = useState([])

  // History & Audit
  const [historySubtab, setHistorySubtab] = useState('playback')
  const [playbackHistory, setPlaybackHistory] = useState([])
  const [moderationHistory, setModerationHistory] = useState([])
  const [auditLogs, setAuditLogs] = useState([])

  const notify = (type, text) => {
    setBanner({ type, text })
    setTimeout(() => setBanner({ type: '', text: '' }), 4500)
  }

  const fetchPending = useCallback(async () => {
    try {
      const { data } = await api.get('/admin/requests')
      setPendingRequests(data.data || [])
    } catch (err) {
      console.error(err)
    }
  }, [])

  const fetchSettings = useCallback(async () => {
    try {
      const { data } = await api.get('/admin/settings')
      setSettings(data.data)
    } catch (err) {
      console.error(err)
    }
  }, [])

  const fetchBlacklists = useCallback(async () => {
    try {
      const { data } = await api.get('/admin/blacklists')
      setBlacklists(data.data || [])
    } catch (err) {
      console.error(err)
    }
  }, [])

  const fetchPlaylist = useCallback(async () => {
    try {
      const { data } = await api.get('/admin/playlist')
      setPlaylist(data.data || [])
    } catch (err) {
      console.error(err)
    }
  }, [])

  const fetchHistory = useCallback(async () => {
    try {
      const [pb, mod, aud] = await Promise.all([
        api.get('/admin/history/playback'),
        api.get('/admin/history/moderation'),
        api.get('/admin/audit-logs'),
      ])
      setPlaybackHistory(pb.data?.data || [])
      setModerationHistory(mod.data?.data || [])
      setAuditLogs(aud.data?.data || [])
    } catch (err) {
      console.error(err)
    }
  }, [])

  useEffect(() => {
    fetchPending()
    fetchSettings()
    fetchBlacklists()
    fetchPlaylist()
    fetchHistory()
  }, [fetchPending, fetchSettings, fetchBlacklists, fetchPlaylist, fetchHistory])

  useEffect(() => {
    if (adminSignal > 0) fetchPending()
  }, [adminSignal, fetchPending])

  // ── Moderation Actions ──
  const handleApprove = async (id) => {
    try {
      await api.post(`/admin/requests/${id}/approve`)
      notify('success', 'Request disetujui dan masuk antrean.')
      fetchPending()
      refreshPublicState()
    } catch (err) {
      notify('error', err.response?.data?.message || 'Gagal menyetujui request.')
    }
  }

  const handleReject = async (id) => {
    try {
      const reason = rejectReasons[id] || 'Ditolak oleh Admin.'
      await api.post(`/admin/requests/${id}/reject`, { reason })
      notify('success', 'Request ditolak.')
      fetchPending()
    } catch (err) {
      notify('error', err.response?.data?.message || 'Gagal menolak request.')
    }
  }

  // ── Queue Actions ──
  const handleQueueAction = async (id, action) => {
    try {
      await api.patch(`/queue/${id}`, { action })
      refreshPublicState()
    } catch (err) {
      notify('error', err.response?.data?.message || 'Gagal mengubah urutan queue.')
    }
  }

  const handleQueueRemove = async (id) => {
    try {
      await api.delete(`/queue/${id}`)
      refreshPublicState()
      notify('success', 'Lagu dihapus dari antrean.')
    } catch (err) {
      notify('error', err.response?.data?.message || 'Gagal menghapus dari queue.')
    }
  }

  const handleDropReorder = async (dropIdx) => {
    if (dragIdx === null || dragIdx === dropIdx) return
    const items = [...queue]
    const [moved] = items.splice(dragIdx, 1)
    items.splice(dropIdx, 0, moved)
    setDragIdx(null)
    try {
      await api.patch('/queue/reorder', { ordered_ids: items.map((i) => i._id) })
      refreshPublicState()
    } catch (err) {
      notify('error', err.response?.data?.message || 'Gagal menyimpan urutan drag-and-drop.')
    }
  }

  const handleManualSearch = async (e) => {
    e.preventDefault()
    if (manualQuery.trim().length < 2) return
    setSearchingManual(true)
    try {
      const { data } = await api.get(`/music/search?q=${encodeURIComponent(manualQuery.trim())}`)
      setManualResults(data.data || [])
    } catch (err) {
      notify('error', err.response?.data?.message || 'Pencarian YouTube gagal.')
    } finally {
      setSearchingManual(false)
    }
  }

  const handleManualAdd = async (videoId) => {
    try {
      await api.post('/queue', { video_id: videoId })
      notify('success', 'Lagu ditambahkan ke antrean.')
      refreshPublicState()
    } catch (err) {
      notify('error', err.response?.data?.message || 'Gagal menambahkan lagu ke antrean.')
    }
  }

  const handlePlayerControl = async (endpoint) => {
    try {
      await api.post(`/player/${endpoint}`)
      refreshPublicState()
    } catch (err) {
      notify('error', err.response?.data?.message || `Gagal menjalankan ${endpoint}.`)
    }
  }

  // ── Settings Actions ──
  const handleSaveSettings = async (e) => {
    e.preventDefault()
    try {
      const { data } = await api.patch('/admin/settings', {
        guest_request_limit: Number(settings.guest_request_limit),
        student_request_limit: Number(settings.student_request_limit),
        guest_cooldown_minutes: Number(settings.guest_cooldown_minutes),
        student_cooldown_minutes: Number(settings.student_cooldown_minutes),
        recently_played_minutes: Number(settings.recently_played_minutes),
        max_track_duration_seconds: Number(settings.max_track_duration_seconds),
        moderation_mode: settings.moderation_mode,
        age_restricted_policy: settings.age_restricted_policy,
        request_status: settings.request_status,
        schedule: settings.schedule || [],
      })
      setSettings(data.data)
      notify('success', 'Pengaturan sistem berhasil disimpan.')
    } catch (err) {
      notify('error', err.response?.data?.message || 'Gagal menyimpan pengaturan.')
    }
  }

  const addScheduleSlot = () => {
    setSettings((s) => ({
      ...s,
      schedule: [...(s.schedule || []), { day: 'MON', start_time: '08:00', end_time: '17:00' }],
    }))
  }

  // ── Blacklist Actions ──
  const handleAddBlacklist = async (e) => {
    e.preventDefault()
    try {
      await api.post('/admin/blacklists', blForm)
      setBlForm({ type: 'VIDEO', reference_id: '', name: '', reason: '' })
      fetchBlacklists()
      notify('success', 'Blacklist ditambahkan.')
    } catch (err) {
      notify('error', err.response?.data?.message || 'Gagal menambah blacklist.')
    }
  }

  const handleDeleteBlacklist = async (id) => {
    try {
      await api.delete(`/admin/blacklists/${id}`)
      fetchBlacklists()
    } catch (err) {
      notify('error', err.response?.data?.message || 'Gagal menghapus blacklist.')
    }
  }

  // ── Playlist Actions ──
  const handlePlaylistSearch = async (e) => {
    e.preventDefault()
    if (plQuery.trim().length < 2) return
    try {
      const { data } = await api.get(`/music/search?q=${encodeURIComponent(plQuery.trim())}`)
      setPlResults(data.data || [])
    } catch (err) {
      notify('error', err.response?.data?.message || 'Gagal mencari lagu.')
    }
  }

  const handleAddPlaylist = async (videoId) => {
    try {
      await api.post('/admin/playlist', { video_id: videoId, active: true })
      fetchPlaylist()
      notify('success', 'Lagu ditambahkan ke Campus Playlist.')
    } catch (err) {
      notify('error', err.response?.data?.message || 'Gagal menambah ke Campus Playlist.')
    }
  }

  const handleTogglePlaylist = async (item) => {
    try {
      await api.patch(`/admin/playlist/${item._id}`, { active: !item.active })
      fetchPlaylist()
    } catch (err) {
      notify('error', err.response?.data?.message || 'Gagal mengubah status playlist.')
    }
  }

  const handleDeletePlaylist = async (id) => {
    try {
      await api.delete(`/admin/playlist/${id}`)
      fetchPlaylist()
    } catch (err) {
      notify('error', err.response?.data?.message || 'Gagal menghapus item playlist.')
    }
  }

  const handleLogout = async () => {
    await logout()
    navigate('/login')
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-950 via-gray-900 to-indigo-950 text-white">
      <header className="sticky top-0 z-50 bg-gray-950/85 backdrop-blur-xl border-b border-white/10 px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-violet-500 to-fuchsia-600 flex items-center justify-center">
            <Music2 className="w-4 h-4 text-white" />
          </div>
          <div>
            <span className="font-bold text-white">PrimaMusic</span>
            <span className="ml-2 text-xs text-violet-400 font-semibold uppercase tracking-wider">
              Admin Dashboard
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2 sm:gap-3">
          <span className="text-xs text-gray-400 hidden sm:inline">{user?.name}</span>
          <Link
            to="/"
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-medium"
          >
            <Home className="w-3.5 h-3.5" />
            Publik
          </Link>
          <Link
            to="/player"
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-fuchsia-600/25 hover:bg-fuchsia-600/40 text-fuchsia-200 border border-fuchsia-500/30 text-xs font-medium"
          >
            <PlaySquare className="w-3.5 h-3.5" />
            Campus Player
          </Link>
          <button
            onClick={handleLogout}
            className="p-2 rounded-lg hover:bg-white/10 text-gray-400 hover:text-white"
            title="Logout"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-6">
        {banner.text && (
          <div
            className={`px-4 py-3 rounded-xl border text-sm ${
              banner.type === 'error'
                ? 'bg-red-500/10 border-red-500/30 text-red-300'
                : 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
            }`}
          >
            {banner.text}
          </div>
        )}

        {/* Quick Playback Status Bar */}
        <div className="bg-white/5 border border-white/10 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-4">
          <div className="min-w-0">
            <p className="text-xs text-violet-300 uppercase font-semibold">
              Now Playing ({playerState?.status || 'IDLE'})
            </p>
            <p className="text-sm font-semibold text-white truncate">
              {playerState?.track ? `${playerState.track.title} — ${playerState.track.channel}` : 'Belum ada lagu diputar'}
            </p>
          </div>
          <div className="flex items-center gap-2">
            {playerState?.status === 'PAUSED' ? (
              <button
                onClick={() => handlePlayerControl('resume')}
                className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold flex items-center gap-1"
              >
                <RotateCw className="w-3.5 h-3.5" /> Resume
              </button>
            ) : (
              <button
                onClick={() => handlePlayerControl('play')}
                className="px-3 py-1.5 rounded-lg bg-violet-600 hover:bg-violet-500 text-xs font-semibold flex items-center gap-1"
              >
                <Play className="w-3.5 h-3.5" /> Play
              </button>
            )}
            <button
              onClick={() => handlePlayerControl('pause')}
              className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-medium flex items-center gap-1"
            >
              <Pause className="w-3.5 h-3.5" /> Pause
            </button>
            <button
              onClick={() => handlePlayerControl('skip')}
              className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-medium flex items-center gap-1"
            >
              <SkipForward className="w-3.5 h-3.5" /> Skip
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex flex-wrap gap-2 border-b border-white/10 pb-3">
          {[
            { id: 'queue', label: `Moderasi & Queue (${pendingRequests.length})`, icon: ListVideo },
            { id: 'settings', label: 'Settings & Jadwal', icon: Settings },
            { id: 'blacklists', label: `Blacklist (${blacklists.length})`, icon: ShieldBan },
            { id: 'playlist', label: `Campus Playlist (${playlist.length})`, icon: Music2 },
            { id: 'history', label: 'History & Audit Log', icon: History },
          ].map((t) => {
            const Icon = t.icon
            return (
              <button
                key={t.id}
                onClick={() => {
                  setTab(t.id)
                  if (t.id === 'history') fetchHistory()
                }}
                className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-medium transition-colors ${
                  tab === t.id
                    ? 'bg-violet-600 text-white'
                    : 'bg-white/5 text-gray-300 hover:bg-white/10'
                }`}
              >
                <Icon className="w-4 h-4" />
                {t.label}
              </button>
            )
          })}
        </div>

        {/* TAB 1: MODERATION & QUEUE */}
        {tab === 'queue' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Moderation Panel */}
            <section className="lg:col-span-6 bg-white/5 border border-white/10 rounded-2xl overflow-hidden flex flex-col max-h-[680px]">
              <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between">
                <h2 className="font-semibold text-white">Moderasi Request</h2>
                <span className="px-2.5 py-0.5 rounded-full bg-yellow-500/20 text-yellow-300 text-xs font-semibold">
                  {pendingRequests.length}
                </span>
              </div>
              <div className="divide-y divide-white/5 overflow-y-auto flex-1">
                {pendingRequests.length === 0 ? (
                  <p className="text-center py-10 text-gray-500 text-sm">Tidak ada request menunggu moderasi.</p>
                ) : (
                  pendingRequests.map((req) => (
                    <div key={req._id} className="p-4 space-y-2.5">
                      <div className="flex items-start gap-3">
                        {req.track_id?.thumbnail && (
                          <img
                            src={req.track_id.thumbnail}
                            alt=""
                            className="w-12 h-12 rounded-lg object-cover flex-shrink-0"
                          />
                        )}
                        <div className="flex-1 min-w-0">
                          <p className="font-medium text-sm text-white truncate">{req.track_id?.title}</p>
                          <p className="text-xs text-gray-400 truncate">
                            {req.track_id?.channel} · {formatDurationSeconds(req.track_id?.duration)}
                          </p>
                          <div className="flex flex-wrap items-center gap-2 mt-1">
                            <span
                              className={`text-[11px] px-2 py-0.5 rounded-full border ${
                                req.status === 'NEEDS_REVIEW'
                                  ? 'bg-orange-500/20 text-orange-300 border-orange-500/30'
                                  : 'bg-yellow-500/20 text-yellow-300 border-yellow-500/30'
                              }`}
                            >
                              {req.status}
                            </span>
                            {req.track_id?.age_limit >= 18 && (
                              <span className="text-[11px] px-2 py-0.5 rounded-full bg-red-500/20 text-red-300 border border-red-500/30">
                                18+
                              </span>
                            )}
                            <span className="text-xs text-gray-400">
                              dari {req.user_id ? `${req.user_id.name} (${req.user_id.student_id})` : 'Guest'}
                            </span>
                          </div>
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <input
                          type="text"
                          placeholder="Alasan (opsional untuk reject)..."
                          value={rejectReasons[req._id] || ''}
                          onChange={(e) =>
                            setRejectReasons((r) => ({ ...r, [req._id]: e.target.value }))
                          }
                          className="flex-1 min-w-[160px] bg-white/5 border border-white/10 rounded-lg px-3 py-1.5 text-xs text-white placeholder-gray-500"
                        />
                        <button
                          onClick={() => handleApprove(req._id)}
                          className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600/25 hover:bg-emerald-600/40 text-emerald-300 text-xs font-medium"
                        >
                          <CheckCircle className="w-3.5 h-3.5" /> Approve
                        </button>
                        <button
                          onClick={() => handleReject(req._id)}
                          className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-red-600/25 hover:bg-red-600/40 text-red-300 text-xs font-medium"
                        >
                          <XCircle className="w-3.5 h-3.5" /> Reject
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </section>

            {/* Queue + Manual Add */}
            <section className="lg:col-span-6 space-y-6">
              <div className="bg-white/5 border border-white/10 rounded-2xl overflow-hidden">
                <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between">
                  <h2 className="font-semibold text-white">Kelola Antrean (Drag / Reorder / Play Next)</h2>
                  <span className="text-xs text-gray-400">{queue.length} lagu</span>
                </div>
                <div className="divide-y divide-white/5 max-h-96 overflow-y-auto p-2">
                  {queue.length === 0 ? (
                    <p className="text-center py-8 text-gray-500 text-sm">Antrean kosong.</p>
                  ) : (
                    queue.map((item, idx) => (
                      <div
                        key={item._id}
                        draggable
                        onDragStart={() => setDragIdx(idx)}
                        onDragOver={(e) => e.preventDefault()}
                        onDrop={() => handleDropReorder(idx)}
                        className="p-2.5 rounded-xl hover:bg-white/5 flex items-center gap-2.5 cursor-grab"
                      >
                        <span className="text-xs font-bold text-violet-400 w-5 text-center">{idx + 1}</span>
                        {item.track_id?.thumbnail && (
                          <img src={item.track_id.thumbnail} alt="" className="w-9 h-9 rounded object-cover" />
                        )}
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium text-white truncate">{item.track_id?.title}</p>
                          <p className="text-xs text-gray-400 truncate">{item.track_id?.channel}</p>
                        </div>
                        <div className="flex items-center gap-1">
                          <button
                            onClick={() => handleQueueAction(item._id, 'play_next')}
                            title="Play Next"
                            className="p-1.5 rounded hover:bg-violet-500/20 text-violet-300"
                          >
                            <Zap className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => handleQueueAction(item._id, 'move_up')}
                            title="Move Up"
                            disabled={idx === 0}
                            className="p-1.5 rounded hover:bg-white/10 text-gray-300 disabled:opacity-30"
                          >
                            <ArrowUp className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => handleQueueAction(item._id, 'move_down')}
                            title="Move Down"
                            disabled={idx === queue.length - 1}
                            className="p-1.5 rounded hover:bg-white/10 text-gray-300 disabled:opacity-30"
                          >
                            <ArrowDown className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => handleQueueRemove(item._id)}
                            title="Hapus"
                            className="p-1.5 rounded hover:bg-red-500/20 text-red-400"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>

              {/* Manual Add via YouTube Search */}
              <div className="bg-white/5 border border-white/10 rounded-2xl p-4 space-y-3">
                <h3 className="font-semibold text-sm text-white">Manual Add ke Queue</h3>
                <form onSubmit={handleManualSearch} className="flex gap-2">
                  <input
                    type="text"
                    value={manualQuery}
                    onChange={(e) => setManualQuery(e.target.value)}
                    placeholder="Cari lagu YouTube..."
                    className="flex-1 bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-xs text-white"
                  />
                  <button
                    type="submit"
                    disabled={searchingManual}
                    className="px-3.5 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-xs font-semibold flex items-center gap-1"
                  >
                    <Search className="w-3.5 h-3.5" /> Cari
                  </button>
                </form>
                {manualResults.length > 0 && (
                  <ul className="divide-y divide-white/5 max-h-56 overflow-y-auto">
                    {manualResults.map((t) => (
                      <li key={t.video_id} className="py-2 flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-xs font-medium text-white truncate">{t.title}</p>
                          <p className="text-[11px] text-gray-400 truncate">{t.channel}</p>
                        </div>
                        <button
                          onClick={() => handleManualAdd(t.video_id)}
                          className="px-2.5 py-1 rounded-lg bg-emerald-600/25 hover:bg-emerald-600/40 text-emerald-300 text-xs flex items-center gap-1 flex-shrink-0"
                        >
                          <Plus className="w-3 h-3" /> Add
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </section>
          </div>
        )}

        {/* TAB 2: SETTINGS & SCHEDULE */}
        {tab === 'settings' && settings && (
          <form onSubmit={handleSaveSettings} className="bg-white/5 border border-white/10 rounded-2xl p-6 space-y-5">
            <h2 className="font-semibold text-white text-lg">Pengaturan Request, Moderasi & Jadwal</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {[
                ['guest_request_limit', 'Kuota Harian Guest'],
                ['student_request_limit', 'Kuota Harian Mahasiswa'],
                ['guest_cooldown_minutes', 'Cooldown Guest (menit)'],
                ['student_cooldown_minutes', 'Cooldown Mahasiswa (menit)'],
                ['recently_played_minutes', 'Recently Played (menit)'],
                ['max_track_duration_seconds', 'Durasi Maksimal (detik)'],
              ].map(([key, label]) => (
                <div key={key}>
                  <label className="text-xs text-gray-400 block mb-1">{label}</label>
                  <input
                    type="number"
                    min={0}
                    value={settings[key] ?? 0}
                    onChange={(e) => setSettings({ ...settings, [key]: e.target.value })}
                    className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-sm text-white"
                  />
                </div>
              ))}

              <div>
                <label className="text-xs text-gray-400 block mb-1">Moderation Mode</label>
                <select
                  value={settings.moderation_mode}
                  onChange={(e) => setSettings({ ...settings, moderation_mode: e.target.value })}
                  className="w-full bg-gray-900 border border-white/10 rounded-xl px-3 py-2 text-sm text-white"
                >
                  <option value="HYBRID">HYBRID</option>
                  <option value="STRICT">STRICT</option>
                  <option value="AUTO">AUTO</option>
                </select>
              </div>

              <div>
                <label className="text-xs text-gray-400 block mb-1">Age-Restricted (18+) Policy</label>
                <select
                  value={settings.age_restricted_policy}
                  onChange={(e) => setSettings({ ...settings, age_restricted_policy: e.target.value })}
                  className="w-full bg-gray-900 border border-white/10 rounded-xl px-3 py-2 text-sm text-white"
                >
                  <option value="MANUAL_REVIEW">MANUAL_REVIEW</option>
                  <option value="AUTO_REJECT">AUTO_REJECT</option>
                </select>
              </div>

              <div>
                <label className="text-xs text-gray-400 block mb-1">Status Request</label>
                <select
                  value={settings.request_status}
                  onChange={(e) => setSettings({ ...settings, request_status: e.target.value })}
                  className="w-full bg-gray-900 border border-white/10 rounded-xl px-3 py-2 text-sm text-white"
                >
                  <option value="OPEN">OPEN</option>
                  <option value="CLOSED">CLOSED</option>
                  <option value="SCHEDULED">SCHEDULED</option>
                </select>
              </div>
            </div>

            <div className="space-y-3 pt-2 border-t border-white/10">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-white">Jadwal Operasional (WITA)</h3>
                <button
                  type="button"
                  onClick={addScheduleSlot}
                  className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-medium"
                >
                  + Tambah Slot
                </button>
              </div>
              {(settings.schedule || []).map((slot, i) => (
                <div key={i} className="flex flex-wrap items-center gap-2">
                  <select
                    value={slot.day}
                    onChange={(e) => {
                      const next = [...settings.schedule]
                      next[i] = { ...next[i], day: e.target.value }
                      setSettings({ ...settings, schedule: next })
                    }}
                    className="bg-gray-900 border border-white/10 rounded-lg px-3 py-1.5 text-xs text-white"
                  >
                    {DAYS.map((d) => (
                      <option key={d} value={d}>{d}</option>
                    ))}
                  </select>
                  <input
                    type="time"
                    value={slot.start_time}
                    onChange={(e) => {
                      const next = [...settings.schedule]
                      next[i] = { ...next[i], start_time: e.target.value }
                      setSettings({ ...settings, schedule: next })
                    }}
                    className="bg-white/5 border border-white/10 rounded-lg px-3 py-1.5 text-xs text-white"
                  />
                  <span className="text-xs text-gray-400">s/d</span>
                  <input
                    type="time"
                    value={slot.end_time}
                    onChange={(e) => {
                      const next = [...settings.schedule]
                      next[i] = { ...next[i], end_time: e.target.value }
                      setSettings({ ...settings, schedule: next })
                    }}
                    className="bg-white/5 border border-white/10 rounded-lg px-3 py-1.5 text-xs text-white"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const next = settings.schedule.filter((_, idx) => idx !== i)
                      setSettings({ ...settings, schedule: next })
                    }}
                    className="p-1.5 rounded hover:bg-red-500/20 text-red-400"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>

            <button
              type="submit"
              className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 hover:from-violet-500 hover:to-fuchsia-500 text-sm font-semibold"
            >
              Simpan Pengaturan
            </button>
          </form>
        )}

        {/* TAB 3: BLACKLIST */}
        {tab === 'blacklists' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <form onSubmit={handleAddBlacklist} className="lg:col-span-4 bg-white/5 border border-white/10 rounded-2xl p-5 space-y-3 h-fit">
              <h2 className="font-semibold text-white">Tambah Blacklist</h2>
              <select
                value={blForm.type}
                onChange={(e) => setBlForm({ ...blForm, type: e.target.value })}
                className="w-full bg-gray-900 border border-white/10 rounded-xl px-3 py-2 text-sm text-white"
              >
                <option value="VIDEO">VIDEO</option>
                <option value="CHANNEL">CHANNEL</option>
                <option value="KEYWORD">KEYWORD</option>
              </select>
              {blForm.type !== 'KEYWORD' && (
                <input
                  type="text"
                  placeholder={blForm.type === 'VIDEO' ? 'YouTube video_id (11 char)' : 'Channel reference (opsional)'}
                  value={blForm.reference_id}
                  onChange={(e) => setBlForm({ ...blForm, reference_id: e.target.value })}
                  required={blForm.type === 'VIDEO'}
                  className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-sm text-white"
                />
              )}
              <input
                type="text"
                required
                placeholder="Nama / Kata Kunci"
                value={blForm.name}
                onChange={(e) => setBlForm({ ...blForm, name: e.target.value })}
                className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-sm text-white"
              />
              <input
                type="text"
                placeholder="Alasan pemblokiran"
                value={blForm.reason}
                onChange={(e) => setBlForm({ ...blForm, reason: e.target.value })}
                className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-sm text-white"
              />
              <button
                type="submit"
                className="w-full py-2.5 rounded-xl bg-red-600 hover:bg-red-500 text-sm font-semibold"
              >
                Tambah ke Blacklist
              </button>
            </form>

            <div className="lg:col-span-8 bg-white/5 border border-white/10 rounded-2xl overflow-hidden">
              <div className="px-5 py-4 border-b border-white/10 font-semibold">Daftar Blacklist</div>
              <div className="divide-y divide-white/5">
                {blacklists.length === 0 ? (
                  <p className="text-center py-8 text-gray-500 text-sm">Belum ada blacklist.</p>
                ) : (
                  blacklists.map((bl) => (
                    <div key={bl._id} className="p-4 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <span className="text-[11px] px-2 py-0.5 rounded bg-red-500/20 text-red-300 font-semibold mr-2">
                          {bl.type}
                        </span>
                        <span className="text-sm font-medium text-white">{bl.name}</span>
                        {bl.reference_id && <span className="text-xs text-gray-400 ml-2">({bl.reference_id})</span>}
                        {bl.reason && <p className="text-xs text-gray-400 mt-1">Alasan: {bl.reason}</p>}
                      </div>
                      <button
                        onClick={() => handleDeleteBlacklist(bl._id)}
                        className="p-2 rounded-lg hover:bg-red-500/20 text-red-400"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        )}

        {/* TAB 4: CAMPUS PLAYLIST */}
        {tab === 'playlist' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-5 bg-white/5 border border-white/10 rounded-2xl p-5 space-y-3 h-fit">
              <h2 className="font-semibold text-white">Tambah ke Campus Playlist (Fallback)</h2>
              <form onSubmit={handlePlaylistSearch} className="flex gap-2">
                <input
                  type="text"
                  value={plQuery}
                  onChange={(e) => setPlQuery(e.target.value)}
                  placeholder="Cari lagu YouTube..."
                  className="flex-1 bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-xs text-white"
                />
                <button
                  type="submit"
                  className="px-3.5 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-xs font-semibold"
                >
                  Cari
                </button>
              </form>
              <ul className="divide-y divide-white/5 max-h-72 overflow-y-auto">
                {plResults.map((t) => (
                  <li key={t.video_id} className="py-2 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-white truncate">{t.title}</p>
                      <p className="text-[11px] text-gray-400 truncate">{t.channel}</p>
                    </div>
                    <button
                      onClick={() => handleAddPlaylist(t.video_id)}
                      className="px-2.5 py-1 rounded-lg bg-emerald-600/25 hover:bg-emerald-600/40 text-emerald-300 text-xs flex-shrink-0"
                    >
                      + Playlist
                    </button>
                  </li>
                ))}
              </ul>
            </div>

            <div className="lg:col-span-7 bg-white/5 border border-white/10 rounded-2xl overflow-hidden">
              <div className="px-5 py-4 border-b border-white/10 font-semibold">Campus Playlist Items</div>
              <div className="divide-y divide-white/5">
                {playlist.length === 0 ? (
                  <p className="text-center py-8 text-gray-500 text-sm">Campus Playlist masih kosong.</p>
                ) : (
                  playlist.map((item) => (
                    <div key={item._id} className="p-4 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-white truncate">{item.track_id?.title}</p>
                        <p className="text-xs text-gray-400 truncate">{item.track_id?.channel}</p>
                      </div>
                      <div className="flex items-center gap-2 flex-shrink-0">
                        <button
                          onClick={() => handleTogglePlaylist(item)}
                          className={`px-2.5 py-1 rounded-lg text-xs font-medium ${
                            item.active
                              ? 'bg-emerald-500/20 text-emerald-300'
                              : 'bg-gray-600/30 text-gray-400'
                          }`}
                        >
                          {item.active ? 'Aktif' : 'Nonaktif'}
                        </button>
                        <button
                          onClick={() => handleDeletePlaylist(item._id)}
                          className="p-1.5 rounded-lg hover:bg-red-500/20 text-red-400"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        )}

        {/* TAB 5: HISTORY & AUDIT LOG */}
        {tab === 'history' && (
          <div className="bg-white/5 border border-white/10 rounded-2xl overflow-hidden">
            <div className="px-5 py-3 border-b border-white/10 flex flex-wrap gap-2">
              {[
                ['playback', 'Playback History'],
                ['moderation', 'Moderation History'],
                ['audit', 'Audit Logs'],
              ].map(([id, label]) => (
                <button
                  key={id}
                  onClick={() => setHistorySubtab(id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 ${
                    historySubtab === id ? 'bg-violet-600 text-white' : 'bg-white/5 text-gray-300'
                  }`}
                >
                  <FileText className="w-3.5 h-3.5" /> {label}
                </button>
              ))}
            </div>

            <div className="divide-y divide-white/5 max-h-[540px] overflow-y-auto">
              {historySubtab === 'playback' &&
                (playbackHistory.length === 0 ? (
                  <p className="text-center py-8 text-gray-500 text-sm">Belum ada histori playback.</p>
                ) : (
                  playbackHistory.map((h) => (
                    <div key={h._id} className="px-5 py-3 flex items-center justify-between gap-3 text-xs">
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-white truncate">{h.track_id?.title}</p>
                        <p className="text-gray-400">
                          {h.requested_by_user?.name || (h.requested_by_guest ? 'Guest' : 'Campus Playlist')} ·{' '}
                          {new Date(h.started_at).toLocaleString()}
                        </p>
                      </div>
                      <span className="px-2.5 py-1 rounded-full bg-white/10 font-semibold">{h.status}</span>
                    </div>
                  ))
                ))}

              {historySubtab === 'moderation' &&
                (moderationHistory.length === 0 ? (
                  <p className="text-center py-8 text-gray-500 text-sm">Belum ada histori moderasi.</p>
                ) : (
                  moderationHistory.map((m) => (
                    <div key={m._id} className="px-5 py-3 flex items-center justify-between gap-3 text-xs">
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-white truncate">
                          {m.request_id?.track_id?.title || 'Track'} — {m.action}
                        </p>
                        <p className="text-gray-400">
                          Moderator: {m.moderator_id?.name} · {m.reason || '-'}
                        </p>
                      </div>
                      <span className="text-gray-400">{new Date(m.created_at).toLocaleString()}</span>
                    </div>
                  ))
                ))}

              {historySubtab === 'audit' &&
                (auditLogs.length === 0 ? (
                  <p className="text-center py-8 text-gray-500 text-sm">Belum ada audit log.</p>
                ) : (
                  auditLogs.map((a) => (
                    <div key={a._id} className="px-5 py-3 flex items-center justify-between gap-3 text-xs">
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-white">
                          [{a.actor_type}] {a.action}
                        </p>
                        <p className="text-gray-400 truncate">
                          Actor: {a.actor_id?.name || a.actor_type} · Target: {a.target || '-'}
                        </p>
                      </div>
                      <span className="text-gray-400 flex-shrink-0">
                        {new Date(a.created_at).toLocaleString()}
                      </span>
                    </div>
                  ))
                ))}
            </div>
          </div>
        )}
      </main>
    </div>
  )
}
