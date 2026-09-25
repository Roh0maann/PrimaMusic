import { useState, useEffect, useRef } from 'react'
import { useAuth } from '../context/AuthContext'
import { useSocket } from '../context/SocketContext'
import api from '../services/api'
import {
  Play, Pause, SkipForward, Music2, LogOut,
  ListMusic, Disc3, Loader2, CheckCircle, XCircle, Trash2, GripVertical
} from 'lucide-react'
import { useNavigate } from 'react-router-dom'

function formatDuration(ms) {
  const totalSec = Math.floor((ms || 0) / 1000)
  const m = Math.floor(totalSec / 60)
  const s = totalSec % 60
  return `${m}:${s.toString().padStart(2, '0')}`
}

const STATUS_BADGE = {
  PENDING:      { label: 'Pending',      cls: 'bg-yellow-500/20 text-yellow-400 border-yellow-500/30' },
  NEEDS_REVIEW: { label: 'Review',       cls: 'bg-orange-500/20 text-orange-400 border-orange-500/30' },
  APPROVED:     { label: 'Approved',     cls: 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30' },
  QUEUED:       { label: 'In Queue',     cls: 'bg-blue-500/20 text-blue-400 border-blue-500/30' },
  PLAYING:      { label: 'Playing',      cls: 'bg-violet-500/20 text-violet-400 border-violet-500/30' },
  REJECTED:     { label: 'Rejected',     cls: 'bg-red-500/20 text-red-400 border-red-500/30' },
}

export default function OperatorPage() {
  const { user, logout } = useAuth()
  const { nowPlaying: liveNowPlaying, queue: liveQueue } = useSocket()
  const navigate = useNavigate()

  const [nowPlaying, setNowPlaying] = useState(null)
  const [queue, setQueue] = useState([])
  const [pendingRequests, setPendingRequests] = useState([])
  
  const [isPlaying, setIsPlaying] = useState(false)
  const [loading, setLoading] = useState({ play: false, pause: false, skip: false })
  const [loadingReq, setLoadingReq] = useState(true)
  const [moderating, setModerating] = useState({})
  
  const audioRef = useRef(new Audio())

  useEffect(() => { fetchNowPlaying(); fetchQueue(); fetchPending() }, [])
  useEffect(() => { if (liveNowPlaying !== undefined) { setNowPlaying(liveNowPlaying); setIsPlaying(!!liveNowPlaying) } }, [liveNowPlaying])
  useEffect(() => { 
    if (liveQueue.length >= 0) {
      setQueue(liveQueue)
      // Also refresh pending when queue changes, as status might have changed
      fetchPending()
    }
  }, [liveQueue])

  // Audio Playback Logic
  useEffect(() => {
    const audio = audioRef.current
    if (nowPlaying?.preview_url) {
      if (audio.src !== nowPlaying.preview_url) {
        audio.src = nowPlaying.preview_url
      }
      if (isPlaying) {
        audio.play().catch(e => console.error("Auto-play prevented or error:", e))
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
      setNowPlaying(data.data?.track_id || null)
      setIsPlaying(!!data.data)
    } catch (err) { console.error(err) }
  }

  const fetchQueue = async () => {
    try {
      const { data } = await api.get('/queue')
      setQueue(data.data)
    } catch (err) { console.error(err) }
  }

  const fetchPending = async () => {
    setLoadingReq(true)
    try {
      const { data } = await api.get('/requests')
      setPendingRequests(data.data)
    } finally { setLoadingReq(false) }
  }

  const handleControl = async (action) => {
    setLoading(l => ({ ...l, [action]: true }))
    try {
      await api.post(`/queue/${action}`)
      await fetchNowPlaying()
      await fetchQueue()
      if (action === 'play') setIsPlaying(true)
      if (action === 'pause') setIsPlaying(false)
    } catch (err) {
      console.error(err)
    } finally {
      setLoading(l => ({ ...l, [action]: false }))
    }
  }

  const handleModerate = async (id, action) => {
    setModerating(m => ({ ...m, [id]: action }))
    try {
      await api.patch(`/requests/${id}/moderate`, { action })
      await fetchPending()
      await fetchQueue()
    } finally {
      setModerating(m => { const n = { ...m }; delete n[id]; return n })
    }
  }

  const handleRemoveFromQueue = async (id) => {
    try {
      await api.delete(`/queue/${id}`)
      await fetchQueue()
    } catch (err) { console.error(err) }
  }

  const handleLogout = () => { logout(); navigate('/login') }

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-950 via-gray-900 to-indigo-950 text-white flex flex-col">
      <header className="sticky top-0 z-50 bg-gray-950/80 backdrop-blur-xl border-b border-white/5 px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-violet-500 to-fuchsia-600 flex items-center justify-center">
            <Music2 className="w-5 h-5 text-white" />
          </div>
          <div>
            <span className="font-bold text-white">PrimaMusic</span>
            <span className="ml-2 text-xs text-fuchsia-400 font-medium uppercase tracking-wider">Studio Control (Operator)</span>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <span className="text-sm text-gray-400">{user?.name}</span>
          <button onClick={handleLogout} className="p-2 rounded-lg hover:bg-white/10 text-gray-400 hover:text-white transition-colors">
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </header>

      <main className="flex-1 max-w-7xl mx-auto w-full px-4 sm:px-6 py-8 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        
        {/* LEFT COLUMN: Player & Moderation */}
        <div className="lg:col-span-7 flex flex-col gap-6">
          
          {/* PLAYER */}
          <div className="bg-white/5 backdrop-blur border border-white/10 rounded-2xl p-6 flex flex-col sm:flex-row items-center gap-6">
            <div className="relative flex-shrink-0">
              <div className={`w-40 h-40 rounded-3xl overflow-hidden shadow-2xl shadow-violet-500/20 ${isPlaying ? 'ring-4 ring-violet-500/40' : ''} transition-all duration-500`}>
                {nowPlaying?.cover ? (
                  <img src={nowPlaying.cover} alt={nowPlaying.title} className={`w-full h-full object-cover ${isPlaying ? 'animate-spin-slow' : ''}`} style={{ animationDuration: '20s' }} />
                ) : (
                  <div className="w-full h-full bg-gradient-to-br from-violet-900 via-purple-900 to-fuchsia-900 flex items-center justify-center">
                    <Disc3 className={`w-16 h-16 text-white/20 ${isPlaying ? 'animate-spin' : ''}`} style={{ animationDuration: '3s' }} />
                  </div>
                )}
              </div>
            </div>
            
            <div className="flex-1 text-center sm:text-left flex flex-col items-center sm:items-start">
              <div className={`inline-flex items-center gap-2 px-3 py-1 mb-3 rounded-full text-xs font-medium border ${isPlaying ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30' : 'bg-gray-700/30 text-gray-500 border-gray-700/50'}`}>
                <span className={`w-1.5 h-1.5 rounded-full ${isPlaying ? 'bg-emerald-400 animate-pulse' : 'bg-gray-600'}`} />
                {isPlaying ? 'ON AIR' : 'OFF AIR'}
              </div>
              
              {nowPlaying ? (
                <>
                  <h2 className="text-xl font-bold text-white line-clamp-1">{nowPlaying.title}</h2>
                  <p className="text-gray-400 text-sm mt-0.5 line-clamp-1">{nowPlaying.artist}</p>
                  <p className="text-violet-400 text-sm mt-2 font-mono">{formatDuration(nowPlaying.duration)}</p>
                </>
              ) : (
                <div className="text-gray-500 mb-2">Belum ada lagu yang diputar</div>
              )}

              <div className="flex items-center gap-4 mt-5">
                <button onClick={() => handleControl('play')} disabled={loading.play || isPlaying} className="w-12 h-12 rounded-full bg-gradient-to-br from-violet-600 to-fuchsia-600 hover:from-violet-500 hover:to-fuchsia-500 flex items-center justify-center shadow-lg shadow-violet-500/30 disabled:opacity-40 transition-all hover:scale-105 active:scale-95">
                  {loading.play ? <Loader2 className="w-5 h-5 animate-spin" /> : <Play className="w-5 h-5 fill-white ml-0.5" />}
                </button>
                <button onClick={() => handleControl('pause')} disabled={loading.pause || !isPlaying} className="w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center disabled:opacity-40 transition-all hover:scale-105 active:scale-95">
                  {loading.pause ? <Loader2 className="w-4 h-4 animate-spin" /> : <Pause className="w-4 h-4 fill-white" />}
                </button>
                <button onClick={() => handleControl('skip')} disabled={loading.skip} className="w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center disabled:opacity-40 transition-all hover:scale-105 active:scale-95">
                  {loading.skip ? <Loader2 className="w-4 h-4 animate-spin" /> : <SkipForward className="w-4 h-4 fill-white" />}
                </button>
              </div>
            </div>
          </div>

          {/* MODERATION PANEL */}
          <section className="bg-white/5 backdrop-blur border border-white/10 rounded-2xl overflow-hidden flex-1 flex flex-col max-h-[600px]">
            <div className="px-6 py-4 border-b border-white/10 flex items-center justify-between">
              <div>
                <h2 className="font-semibold text-white">Review Request</h2>
                <p className="text-xs text-gray-400 mt-0.5">Pilih lagu yang diminta mahasiswa</p>
              </div>
              <span className="px-2.5 py-1 rounded-full bg-yellow-500/20 text-yellow-400 text-xs font-semibold border border-yellow-500/30">
                {pendingRequests.length}
              </span>
            </div>

            <div className="divide-y divide-white/5 overflow-y-auto flex-1">
              {loadingReq ? (
                <div className="flex justify-center py-10"><Loader2 className="w-6 h-6 text-violet-400 animate-spin" /></div>
              ) : pendingRequests.length === 0 ? (
                <div className="text-center py-10 text-gray-500 text-sm">Tidak ada request baru.</div>
              ) : pendingRequests.map(req => (
                <div key={req._id} className="p-4 hover:bg-white/5 transition-colors group">
                  <div className="flex items-start gap-3">
                    {req.track_id?.cover ? (
                      <img src={req.track_id.cover} alt="" className="w-12 h-12 rounded-lg object-cover flex-shrink-0" />
                    ) : (
                      <div className="w-12 h-12 rounded-lg bg-white/10 flex items-center justify-center flex-shrink-0">
                        <Music2 className="w-5 h-5 text-white/60" />
                      </div>
                    )}
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-white text-sm truncate">{req.track_id?.title}</p>
                      <p className="text-gray-400 text-xs truncate">{req.track_id?.artist}</p>
                      <div className="flex items-center gap-2 mt-1">
                        <span className={`text-xs px-2 py-0.5 rounded-full border ${STATUS_BADGE[req.status]?.cls}`}>
                          {STATUS_BADGE[req.status]?.label}
                        </span>
                        <span className="text-xs text-gray-500">dari {req.user_id?.name}</span>
                      </div>
                    </div>
                    {req.status === 'PENDING' && (
                      <div className="flex items-center gap-2 flex-shrink-0">
                        <button onClick={() => handleModerate(req._id, 'approve')} disabled={!!moderating[req._id]} className="p-2 rounded-lg bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 transition-all disabled:opacity-40">
                          {moderating[req._id] === 'approve' ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle className="w-4 h-4" />}
                        </button>
                        <button onClick={() => handleModerate(req._id, 'reject')} disabled={!!moderating[req._id]} className="p-2 rounded-lg bg-red-500/10 hover:bg-red-500/20 text-red-400 transition-all disabled:opacity-40">
                          {moderating[req._id] === 'reject' ? <Loader2 className="w-4 h-4 animate-spin" /> : <XCircle className="w-4 h-4" />}
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </section>

        </div>

        {/* RIGHT COLUMN: Queue Panel */}
        <section className="lg:col-span-5 bg-white/5 backdrop-blur border border-white/10 rounded-2xl overflow-hidden flex flex-col h-[calc(100vh-8rem)]">
          <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <ListMusic className="w-4 h-4 text-violet-400" />
              <h3 className="font-semibold text-white">Live Queue</h3>
            </div>
            <span className="text-xs text-gray-500">{queue.length} lagu</span>
          </div>
          
          <div className="divide-y divide-white/5 overflow-y-auto flex-1 p-2">
            {queue.length === 0 ? (
              <div className="text-center py-20 text-gray-600 text-sm">Antrean kosong</div>
            ) : queue.map((item, idx) => (
              <div key={item._id} className="p-3 rounded-xl hover:bg-white/5 transition-colors group flex items-center gap-3">
                <span className="text-xs font-bold text-violet-500/50 w-5 text-center flex-shrink-0">{idx + 1}</span>
                {item.track_id?.cover ? (
                  <img src={item.track_id.cover} alt="" className="w-10 h-10 rounded-lg object-cover flex-shrink-0 shadow-md" />
                ) : (
                  <div className="w-10 h-10 rounded-lg bg-white/5 flex items-center justify-center flex-shrink-0">
                    <Music2 className="w-4 h-4 text-white/40" />
                  </div>
                )}
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-white truncate">{item.track_id?.title}</p>
                  <p className="text-xs text-gray-400 truncate">{item.track_id?.artist}</p>
                </div>
                
                <button
                  onClick={() => handleRemoveFromQueue(item._id)}
                  className="p-1.5 rounded-lg opacity-0 group-hover:opacity-100 hover:bg-red-500/20 text-red-400 transition-all"
                  title="Hapus dari antrean"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </section>
      </main>
    </div>
  )
}
