import { useState, useEffect, useRef } from 'react'
import { useAuth } from '../context/AuthContext'
import { useSocket } from '../context/SocketContext'
import api from '../services/api'
import {
  LayoutDashboard,
  PlusCircle,
  ListMusic,
  PlayCircle,
  History,
  Library,
  Music,
  LogOut,
  Search,
  Play,
  Pause,
  SkipBack,
  SkipForward,
  Volume2,
  Loader2,
  ArrowUp,
  ArrowDown,
  X,
  Plus,
} from 'lucide-react'
import { useNavigate } from 'react-router-dom'

function formatDuration(ms) {
  if (!ms) return '0:00'
  const totalSec = ms > 1000 ? Math.floor(ms / 1000) : Math.floor(ms)
  const m = Math.floor(totalSec / 60)
  const s = totalSec % 60
  return `${m}:${s.toString().padStart(2, '0')}`
}

export default function OperatorPage() {
  const { user, logout } = useAuth()
  const { nowPlaying: liveNowPlaying, queue: liveQueue } = useSocket()
  const navigate = useNavigate()

  const [activeNav, setActiveNav] = useState('dasbor')
  const [searchTerm, setSearchTerm] = useState('')
  const [nowPlaying, setNowPlaying] = useState(null)
  const [queue, setQueue] = useState([])
  const [pendingRequests, setPendingRequests] = useState([])

  const [isPlaying, setIsPlaying] = useState(false)
  const [loading, setLoading] = useState({ play: false, pause: false, skip: false })
  const [loadingReq, setLoadingReq] = useState(true)
  const [moderating, setModerating] = useState({})

  const audioRef = useRef(new Audio())

  useEffect(() => {
    fetchNowPlaying()
    fetchQueue()
    fetchPending()
  }, [])

  useEffect(() => {
    if (liveNowPlaying !== undefined) {
      setNowPlaying(liveNowPlaying)
      setIsPlaying(!!liveNowPlaying)
    }
  }, [liveNowPlaying])

  useEffect(() => {
    if (liveQueue && liveQueue.length >= 0) {
      setQueue(liveQueue)
      fetchPending()
    }
  }, [liveQueue])

  useEffect(() => {
    const audio = audioRef.current
    if (nowPlaying?.preview_url) {
      if (audio.src !== nowPlaying.preview_url) {
        audio.src = nowPlaying.preview_url
      }
      if (isPlaying) {
        audio.play().catch((e) => console.error('Auto-play prevented or error:', e))
      } else {
        audio.pause()
      }
    } else {
      audio.pause()
    }
  }, [nowPlaying, isPlaying])

  useEffect(() => {
    return () => {
      audioRef.current.pause()
      audioRef.current.src = ''
    }
  }, [])

  const fetchNowPlaying = async () => {
    try {
      const { data } = await api.get('/queue/now-playing')
      setNowPlaying(data.data?.track_id || data.data || null)
      setIsPlaying(!!data.data)
    } catch (err) {
      console.error(err)
    }
  }

  const fetchQueue = async () => {
    try {
      const { data } = await api.get('/queue')
      setQueue(data.data || [])
    } catch (err) {
      console.error(err)
    }
  }

  const fetchPending = async () => {
    setLoadingReq(true)
    try {
      const { data } = await api.get('/requests')
      setPendingRequests(data.data || [])
    } finally {
      setLoadingReq(false)
    }
  }

  const handleControl = async (action) => {
    setLoading((l) => ({ ...l, [action]: true }))
    try {
      await api.post(`/queue/${action}`)
      await fetchNowPlaying()
      await fetchQueue()
      if (action === 'play') setIsPlaying(true)
      if (action === 'pause') setIsPlaying(false)
    } catch (err) {
      console.error(err)
    } finally {
      setLoading((l) => ({ ...l, [action]: false }))
    }
  }

  const handleModerate = async (id, action) => {
    setModerating((m) => ({ ...m, [id]: action }))
    try {
      await api.patch(`/requests/${id}/moderate`, { action })
      await fetchPending()
      await fetchQueue()
    } finally {
      setModerating((m) => {
        const nextState = { ...m }
        delete nextState[id]
        return nextState
      })
    }
  }

  const handleRemoveFromQueue = async (id) => {
    try {
      await api.delete(`/queue/${id}`)
      await fetchQueue()
    } catch (err) {
      console.error(err)
    }
  }

  const handleLogout = () => {
    logout()
    navigate('/login')
  }

  const filteredPending = pendingRequests.filter((req) => {
    if (!searchTerm) return true
    const q = searchTerm.toLowerCase()
    const title = (req.track_id?.title || req.title || '').toLowerCase()
    const artist = (req.track_id?.artist || req.artist || '').toLowerCase()
    const requester = (req.user_id?.name || '').toLowerCase()
    return title.includes(q) || artist.includes(q) || requester.includes(q)
  })

  const filteredQueue = queue.filter((item) => {
    if (!searchTerm) return true
    const q = searchTerm.toLowerCase()
    const title = (item.track_id?.title || item.title || '').toLowerCase()
    const artist = (item.track_id?.artist || item.artist || '').toLowerCase()
    return title.includes(q) || artist.includes(q)
  })

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-900 flex pb-24">
      {/* Sidebar Kiri */}
      <aside className="hidden md:flex w-64 bg-white border-r border-slate-200 p-5 flex-col justify-between shrink-0 sticky top-0 h-screen">
        <div>
          <div className="flex items-center gap-2.5 mb-8 px-1">
            <div className="w-9 h-9 rounded-xl bg-[#0066FF] text-white flex items-center justify-center shadow-sm">
              <Music className="w-5 h-5" />
            </div>
            <span className="text-xl font-bold text-[#0066FF] tracking-tight">
              PrimaMusic
            </span>
          </div>

          <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider px-3 mb-2">
            Menu
          </p>
          <nav className="space-y-1 text-sm">
            <button
              onClick={() => setActiveNav('dasbor')}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl font-medium transition-colors ${
                activeNav === 'dasbor'
                  ? 'bg-[#0066FF] text-white shadow-sm'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <LayoutDashboard className="w-4 h-4" />
              Dasbor
            </button>
            <button
              onClick={() => {
                setActiveNav('permintaan')
                document.getElementById('pending-section')?.scrollIntoView({ behavior: 'smooth' })
              }}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl font-medium transition-colors ${
                activeNav === 'permintaan'
                  ? 'bg-[#0066FF] text-white shadow-sm'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <PlusCircle className="w-4 h-4" />
              Permintaan
            </button>
            <button
              onClick={() => {
                setActiveNav('antrean')
                document.getElementById('queue-management-section')?.scrollIntoView({ behavior: 'smooth' })
              }}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl font-medium transition-colors ${
                activeNav === 'antrean'
                  ? 'bg-[#0066FF] text-white shadow-sm'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <ListMusic className="w-4 h-4" />
              Antrean
            </button>
            <button
              onClick={() => setActiveNav('diputar')}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl font-medium transition-colors ${
                activeNav === 'diputar'
                  ? 'bg-[#0066FF] text-white shadow-sm'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <PlayCircle className="w-4 h-4" />
              Sedang Diputar
            </button>
            <button
              onClick={() => setActiveNav('riwayat')}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl font-medium transition-colors ${
                activeNav === 'riwayat'
                  ? 'bg-[#0066FF] text-white shadow-sm'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <History className="w-4 h-4" />
              Riwayat
            </button>
          </nav>

          <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider px-3 mt-6 mb-2">
            Musik
          </p>
          <nav className="space-y-1 text-sm">
            <button
              onClick={() => setActiveNav('pustaka')}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl font-medium transition-colors ${
                activeNav === 'pustaka'
                  ? 'bg-[#0066FF] text-white shadow-sm'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <Library className="w-4 h-4" />
              Pustaka Musik
            </button>
          </nav>
        </div>

        <div className="border-t border-slate-200 pt-4 space-y-2">
          <div className="flex items-center gap-3 px-2">
            <div className="w-9 h-9 rounded-full bg-blue-100 text-[#0066FF] font-bold text-xs flex items-center justify-center">
              OP
            </div>
            <div className="truncate">
              <p className="text-xs font-bold text-slate-900 truncate">
                {user?.name || 'Operator'}
              </p>
              <p className="text-[11px] text-slate-500">Operator PrimaMusic</p>
            </div>
          </div>
          <button
            onClick={handleLogout}
            className="w-full flex items-center justify-center gap-2 text-xs font-medium text-slate-500 hover:text-red-600 py-2 rounded-xl hover:bg-red-50 transition-colors"
          >
            <LogOut className="w-3.5 h-3.5" />
            Keluar
          </button>
        </div>
      </aside>

      {/* Konten Utama */}
      <main className="flex-1 p-5 md:p-8 max-w-6xl mx-auto space-y-6">
        <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-xl font-bold text-slate-900">Dasbor Operator</h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Kelola permintaan lagu dan antrean musik dengan mudah.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <div className="relative flex-1 sm:w-72">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Cari lagu, penyanyi, atau permintaan..."
                className="w-full bg-white border border-slate-200 rounded-xl pl-9 pr-4 py-2 text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0066FF]/20 focus:border-[#0066FF]"
              />
            </div>

            <div className="hidden sm:flex items-center gap-2 bg-white border border-slate-200 rounded-xl px-3 py-1.5">
              <span className="w-6 h-6 rounded-full bg-[#0066FF] text-white text-[10px] font-bold flex items-center justify-center">
                OP
              </span>
              <span className="text-xs font-semibold text-slate-700">
                {user?.name || 'Operator'}
              </span>
            </div>

            <button
              onClick={handleLogout}
              className="md:hidden p-2 rounded-xl border border-slate-200 bg-white text-slate-600 hover:text-red-600"
              title="Logout"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </header>

        {/* Grid Atas */}
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Sedang Diputar */}
          <div className="bg-white border border-slate-200 rounded-2xl p-6 flex flex-col justify-between">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-bold text-sm text-slate-900">Sedang Diputar</h2>
              <span
                className={`text-[11px] font-semibold px-3 py-1 rounded-full ${
                  isPlaying
                    ? 'bg-emerald-50 text-emerald-600 border border-emerald-200'
                    : 'bg-slate-100 text-slate-500'
                }`}
              >
                {isPlaying ? 'Diputar' : 'Dijeda'}
              </span>
            </div>

            <div className="flex items-center gap-5">
              {nowPlaying?.cover ? (
                <img
                  src={nowPlaying.cover}
                  alt={nowPlaying.title}
                  className="w-24 h-24 rounded-2xl object-cover shadow-sm shrink-0"
                />
              ) : (
                <div className="w-24 h-24 rounded-2xl bg-gradient-to-br from-[#0066FF] to-blue-400 text-white flex items-center justify-center shrink-0 shadow-sm">
                  <Music className="w-10 h-10" />
                </div>
              )}

              <div className="flex-1 min-w-0">
                <h3 className="text-base font-bold text-slate-900 truncate">
                  {nowPlaying?.title || 'Belum ada lagu diputar'}
                </h3>
                <p className="text-xs text-slate-500 truncate mt-0.5">
                  {nowPlaying
                    ? `${nowPlaying.artist} • ${formatDuration(nowPlaying.duration)}`
                    : 'Klik Lanjutkan untuk mulai memutar antrean'}
                </p>

                <div className="mt-3">
                  <div className="flex justify-between text-[10px] text-slate-400 mb-1">
                    <span>{isPlaying ? '2:18' : '0:00'}</span>
                    <span>{formatDuration(nowPlaying?.duration || 222000)}</span>
                  </div>
                  <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className={`h-full bg-[#0066FF] rounded-full transition-all ${
                        isPlaying ? 'w-3/5' : 'w-0'
                      }`}
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 mt-4">
                  <button
                    onClick={() => handleControl('pause')}
                    disabled={loading.pause || !isPlaying}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-medium text-slate-700 disabled:opacity-40 transition-colors"
                  >
                    {loading.pause ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Pause className="w-3.5 h-3.5" />
                    )}
                    Jeda
                  </button>

                  <button
                    onClick={() => handleControl('play')}
                    disabled={loading.play || isPlaying}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-medium text-slate-700 disabled:opacity-40 transition-colors"
                  >
                    {loading.play ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Play className="w-3.5 h-3.5" />
                    )}
                    Lanjutkan
                  </button>

                  <button
                    onClick={() => handleControl('skip')}
                    disabled={loading.skip}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#0066FF] hover:bg-blue-700 text-xs font-semibold text-white disabled:opacity-40 transition-colors"
                  >
                    {loading.skip ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <SkipForward className="w-3.5 h-3.5" />
                    )}
                    Lewati
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Permintaan Menunggu */}
          <div
            id="pending-section"
            className="bg-white border border-slate-200 rounded-2xl p-6 flex flex-col justify-between"
          >
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-bold text-sm text-slate-900">Permintaan Menunggu</h2>
              <span className="text-xs text-slate-400 font-medium">
                {filteredPending.length} permintaan
              </span>
            </div>

            <div className="space-y-3 max-h-56 overflow-y-auto pr-1">
              {loadingReq ? (
                <div className="flex justify-center py-8">
                  <Loader2 className="w-5 h-5 text-[#0066FF] animate-spin" />
                </div>
              ) : filteredPending.length === 0 ? (
                <p className="text-xs text-slate-400 text-center py-8">
                  Tidak ada permintaan menunggu saat ini.
                </p>
              ) : (
                filteredPending.map((req) => (
                  <div
                    key={req._id}
                    className="flex items-center justify-between gap-3 p-3 rounded-xl border border-slate-100 hover:bg-slate-50/80 transition-colors"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-slate-900 truncate">
                        {req.track_id?.title} — {req.track_id?.artist}
                      </p>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        Diajukan oleh {req.user_id?.name || 'Mahasiswa'}
                      </p>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        onClick={() => handleModerate(req._id, 'approve')}
                        disabled={!!moderating[req._id]}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-blue-50 hover:bg-[#0066FF] text-[#0066FF] hover:text-white border border-blue-200 text-xs font-semibold transition-colors disabled:opacity-40"
                      >
                        {moderating[req._id] === 'approve' ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Plus className="w-3.5 h-3.5" />
                        )}
                        Antrean
                      </button>

                      <button
                        onClick={() => handleModerate(req._id, 'reject')}
                        disabled={!!moderating[req._id]}
                        title="Tolak permintaan"
                        className="p-1.5 rounded-lg border border-slate-200 hover:bg-red-50 hover:border-red-200 text-slate-400 hover:text-red-600 transition-colors disabled:opacity-40"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </section>

        {/* Tabel Pengelolaan Antrean */}
        <section
          id="queue-management-section"
          className="bg-white border border-slate-200 rounded-2xl p-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
            <h2 className="font-bold text-base text-slate-900">Pengelolaan Antrean</h2>
            <button
              onClick={() =>
                document.getElementById('pending-section')?.scrollIntoView({ behavior: 'smooth' })
              }
              className="inline-flex items-center gap-1.5 bg-[#0066FF] hover:bg-blue-700 text-white text-xs font-semibold px-4 py-2 rounded-xl transition-colors"
            >
              <Plus className="w-4 h-4" />
              Tambah Lagu
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-100 text-[11px] font-semibold text-slate-400">
                  <th className="py-3 px-3">Posisi</th>
                  <th className="py-3 px-3">Lagu</th>
                  <th className="py-3 px-3">Diminta oleh</th>
                  <th className="py-3 px-3">Status</th>
                  <th className="py-3 px-3">Prioritas</th>
                  <th className="py-3 px-3">Durasi</th>
                  <th className="py-3 px-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {filteredQueue.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-10 text-center text-slate-400">
                      Antrean lagu masih kosong. Setujui permintaan mahasiswa di atas untuk menambahkannya.
                    </td>
                  </tr>
                ) : (
                  filteredQueue.map((item, idx) => (
                    <tr key={item._id || idx} className="hover:bg-slate-50/70">
                      <td className="py-3.5 px-3 font-semibold text-slate-600">
                        {idx + 1}
                      </td>
                      <td className="py-3.5 px-3">
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-xl bg-blue-50 text-[#0066FF] flex items-center justify-center shrink-0">
                            <Music className="w-4 h-4" />
                          </div>
                          <div>
                            <p className="font-bold text-slate-900">
                              {item.track_id?.title} — {item.track_id?.artist}
                            </p>
                            <p className="text-[11px] text-slate-400">
                              Permintaan Mahasiswa
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 px-3 text-slate-600">
                        {item.requested_by?.name || item.user_id?.name || 'Mahasiswa'}
                      </td>
                      <td className="py-3.5 px-3">
                        <span className="inline-flex px-2.5 py-1 rounded-full text-[11px] font-semibold bg-blue-50 text-[#0066FF] border border-blue-200">
                          Dalam antrean
                        </span>
                      </td>
                      <td className="py-3.5 px-3 text-slate-600">Normal</td>
                      <td className="py-3.5 px-3 text-slate-500">
                        {formatDuration(item.track_id?.duration)}
                      </td>
                      <td className="py-3.5 px-3">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            title="Naikkan urutan"
                            className="p-1.5 rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-100"
                          >
                            <ArrowUp className="w-3.5 h-3.5" />
                          </button>
                          <button
                            title="Turunkan urutan"
                            className="p-1.5 rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-100"
                          >
                            <ArrowDown className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => handleRemoveFromQueue(item._id)}
                            title="Hapus dari antrean"
                            className="p-1.5 rounded-lg border border-slate-200 text-slate-500 hover:bg-red-50 hover:text-red-600 hover:border-red-200"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      </main>

      {/* Bottom Audio Player Bar */}
      <footer className="fixed bottom-0 left-0 right-0 bg-white border-t border-slate-200 px-6 py-3 flex items-center justify-between z-40">
        <div className="flex items-center gap-3 w-1/4 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-blue-50 text-[#0066FF] flex items-center justify-center shrink-0">
            <Music className="w-5 h-5" />
          </div>
          <div className="truncate">
            <p className="text-xs font-bold text-slate-900 truncate">
              {nowPlaying?.title || 'Until I Found You'}
            </p>
            <p className="text-[11px] text-slate-500 truncate">
              {nowPlaying?.artist || 'Stephen Sanchez'}
            </p>
          </div>
        </div>

        <div className="flex flex-col items-center w-2/4 max-w-md">
          <div className="flex items-center gap-4 mb-1">
            <button className="text-slate-400 hover:text-slate-700">
              <SkipBack className="w-4 h-4" />
            </button>
            <button
              onClick={() => handleControl(isPlaying ? 'pause' : 'play')}
              className="w-8 h-8 rounded-full bg-[#0066FF] hover:bg-blue-700 text-white flex items-center justify-center transition-colors"
            >
              {isPlaying ? (
                <Pause className="w-4 h-4" />
              ) : (
                <Play className="w-4 h-4 ml-0.5" />
              )}
            </button>
            <button
              onClick={() => handleControl('skip')}
              className="text-slate-400 hover:text-slate-700"
            >
              <SkipForward className="w-4 h-4" />
            </button>
          </div>
          <div className="w-full flex items-center gap-2 text-[10px] text-slate-400">
            <span>{isPlaying ? '1:27' : '0:00'}</span>
            <div className="flex-1 h-1 bg-slate-200 rounded-full overflow-hidden">
              <div
                className={`h-full bg-[#0066FF] rounded-full ${
                  isPlaying ? 'w-2/5' : 'w-0'
                }`}
              />
            </div>
            <span>{formatDuration(nowPlaying?.duration || 222000)}</span>
          </div>
        </div>

        <div className="hidden sm:flex items-center justify-end gap-2 w-1/4 text-slate-400">
          <Volume2 className="w-4 h-4" />
          <div className="w-20 h-1 bg-slate-200 rounded-full overflow-hidden">
            <div className="w-3/4 h-full bg-[#0066FF]" />
          </div>
        </div>
      </footer>
    </div>
  )
}