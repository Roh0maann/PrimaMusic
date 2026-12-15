import { useState, useCallback } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { useSocket } from '../context/SocketContext'
import api from '../services/api'
import YouTubePlayerEmbed from '../components/YouTubePlayerEmbed'
import PublicQueueList from '../components/PublicQueueList'
import {
  Play,
  Pause,
  SkipForward,
  RotateCw,
  Music2,
  LogOut,
  Shield,
  AlertTriangle,
  Loader2,
} from 'lucide-react'

const YT_ERROR_MESSAGES = {
  2: 'Parameter video tidak valid (kode 2)',
  5: 'Error HTML5 player (kode 5)',
  100: 'Video tidak ditemukan atau privat (kode 100)',
  101: 'Pemilik video menonaktifkan embed (kode 101)',
  150: 'Pemilik video menonaktifkan embed (kode 150)',
}

export default function CampusPlayerPage() {
  const { user, logout } = useAuth()
  const { playerState, queue, refreshPublicState } = useSocket()
  const navigate = useNavigate()

  const [busyAction, setBusyAction] = useState(null)
  const [statusMessage, setStatusMessage] = useState('')
  const [errorLog, setErrorLog] = useState([])

  const track = playerState?.track || null
  const status = playerState?.status || 'IDLE'

  const handleControl = async (endpoint) => {
    setBusyAction(endpoint)
    setStatusMessage('')
    try {
      await api.post(`/player/${endpoint}`)
      await refreshPublicState()
    } catch (err) {
      setStatusMessage(err.response?.data?.message || `Gagal menjalankan ${endpoint}.`)
    } finally {
      setBusyAction(null)
    }
  }

  const handleEnded = useCallback(async () => {
    try {
      await api.post('/player/ended')
      await refreshPublicState()
    } catch (err) {
      console.error('[CampusPlayer] Failed to report ended:', err)
    }
  }, [refreshPublicState])

  const handlePlayerError = useCallback(
    async (code) => {
      const msg = YT_ERROR_MESSAGES[code] || `YouTube player error (kode ${code})`
      setErrorLog((prev) => [
        { time: new Date().toLocaleTimeString(), video_id: track?.video_id, msg },
        ...prev.slice(0, 9),
      ])
      try {
        await api.post('/player/error', {
          code,
          message: msg,
          video_id: track?.video_id,
        })
        await refreshPublicState()
      } catch (err) {
        console.error('[CampusPlayer] Failed to report error:', err)
      }
    },
    [track?.video_id, refreshPublicState]
  )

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
            <span className="ml-2 text-xs text-fuchsia-400 font-semibold uppercase tracking-wider">
              Campus Player
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2 sm:gap-3">
          <span className="text-xs text-gray-400 hidden sm:inline">{user?.name}</span>
          <Link
            to="/admin"
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-medium transition-colors"
          >
            <Shield className="w-3.5 h-3.5" />
            Admin Dashboard
          </Link>
          <button
            onClick={handleLogout}
            className="p-2 rounded-lg hover:bg-white/10 text-gray-400 hover:text-white transition-colors"
            title="Logout"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 space-y-5">
          <YouTubePlayerEmbed
            videoId={track?.video_id}
            status={status}
            onEnded={handleEnded}
            onError={handlePlayerError}
          />

          <div className="bg-white/5 backdrop-blur border border-white/10 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="min-w-0">
              <span
                className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold border mb-2 ${
                  status === 'PLAYING'
                    ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                    : status === 'PAUSED'
                      ? 'bg-amber-500/15 text-amber-300 border-amber-500/30'
                      : 'bg-gray-700/40 text-gray-400 border-gray-600/40'
                }`}
              >
                {status}
              </span>
              <h2 className="text-lg font-bold text-white truncate">
                {track ? track.title : 'Tidak ada lagu aktif'}
              </h2>
              <p className="text-sm text-gray-400 truncate">
                {track ? `${track.channel} · ${playerState?.requested_by || ''}` : 'Tekan Play untuk memulai'}
              </p>
            </div>

            <div className="flex items-center gap-2.5 flex-shrink-0">
              {status === 'PAUSED' ? (
                <button
                  onClick={() => handleControl('resume')}
                  disabled={!!busyAction}
                  className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold transition-colors disabled:opacity-40"
                >
                  {busyAction === 'resume' ? <Loader2 className="w-4 h-4 animate-spin" /> : <RotateCw className="w-4 h-4" />}
                  Resume
                </button>
              ) : (
                <button
                  onClick={() => handleControl('play')}
                  disabled={!!busyAction || status === 'PLAYING'}
                  className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 hover:from-violet-500 hover:to-fuchsia-500 text-white text-sm font-semibold transition-colors disabled:opacity-40"
                >
                  {busyAction === 'play' ? <Loader2 className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4" />}
                  Play
                </button>
              )}

              <button
                onClick={() => handleControl('pause')}
                disabled={!!busyAction || status !== 'PLAYING'}
                className="flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-sm font-medium transition-colors disabled:opacity-40"
              >
                <Pause className="w-4 h-4" />
                Pause
              </button>

              <button
                onClick={() => handleControl('skip')}
                disabled={!!busyAction || status === 'IDLE'}
                className="flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-sm font-medium transition-colors disabled:opacity-40"
              >
                <SkipForward className="w-4 h-4" />
                Skip
              </button>
            </div>
          </div>

          {statusMessage && (
            <div className="px-4 py-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-300 text-sm">
              {statusMessage}
            </div>
          )}

          {errorLog.length > 0 && (
            <div className="bg-red-500/10 border border-red-500/30 rounded-2xl p-4 space-y-1.5">
              <div className="flex items-center gap-2 text-red-300 text-xs font-semibold uppercase">
                <AlertTriangle className="w-4 h-4" />
                Auto-Skip Error Log
              </div>
              {errorLog.map((e, i) => (
                <p key={i} className="text-xs text-red-200/90">
                  [{e.time}] ({e.video_id || 'unknown'}): {e.msg}
                </p>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-4">
          <PublicQueueList queue={queue} />
        </div>
      </main>
    </div>
  )
}
