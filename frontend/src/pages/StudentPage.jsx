import { useState, useEffect, useCallback, useRef } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { useSocket } from '../context/SocketContext'
import api from '../services/api'
import NowPlayingHero from '../components/NowPlayingHero'
import SearchBar from '../components/SearchBar'
import SearchResults from '../components/SearchResults'
import MyRequests from '../components/MyRequests'
import PublicQueueList from '../components/PublicQueueList'
import QuotaBanner from '../components/QuotaBanner'
import { LogOut, Music2, LogIn, UserPlus, Shield, PlaySquare, Bell, X } from 'lucide-react'

const NOTIF_LABELS = {
  PENDING: 'Menunggu moderasi Admin',
  NEEDS_REVIEW: 'Sedang ditinjau Admin',
  APPROVED: 'Disetujui & masuk antrean',
  PLAYING: 'Sedang diputar sekarang!',
  PLAYED: 'Selesai diputar',
  REJECTED: 'Ditolak oleh Admin',
  SKIPPED: 'Diskip oleh Admin',
  CANCELLED: 'Dibatalkan',
}

export default function StudentPage() {
  const { user, logout } = useAuth()
  const { playerState, queue, notifications, dismissNotification } = useSocket()
  const navigate = useNavigate()

  const [query, setQuery] = useState('')
  const [searchResults, setSearchResults] = useState([])
  const [myRequests, setMyRequests] = useState([])
  const [quota, setQuota] = useState(null)
  const [searching, setSearching] = useState(false)
  const [searchError, setSearchError] = useState('')
  const [requestingId, setRequestingId] = useState(null)
  const [cancellingId, setCancellingId] = useState(null)
  const [requestError, setRequestError] = useState('')
  const [requestSuccess, setRequestSuccess] = useState('')
  const searchDebounceRef = useRef(null)

  const fetchQuotaAndRequests = useCallback(async () => {
    try {
      if (!user) {
        await api.post('/guest/session').catch(() => {})
      }
      const [qRes, rRes] = await Promise.all([api.get('/quota'), api.get('/requests/my')])
      setQuota(qRes.data?.data || null)
      setMyRequests(rRes.data?.data || [])
    } catch (err) {
      console.error('[StudentPage] Failed loading quota/requests:', err)
    }
  }, [user])

  useEffect(() => {
    fetchQuotaAndRequests()
  }, [fetchQuotaAndRequests])

  // Refresh my requests automatically when Socket.IO receives a request:status update
  useEffect(() => {
    if (notifications.length > 0) {
      fetchQuotaAndRequests()
    }
  }, [notifications.length, fetchQuotaAndRequests])

  const handleSearch = (q) => {
    setQuery(q)
    setSearchError('')
    if (searchDebounceRef.current) clearTimeout(searchDebounceRef.current)

    if (!q || q.trim().length < 2) {
      setSearchResults([])
      setSearching(false)
      return
    }

    setSearching(true)
    searchDebounceRef.current = setTimeout(async () => {
      try {
        const { data } = await api.get(`/music/search?q=${encodeURIComponent(q.trim())}`)
        setSearchResults(data.data || [])
      } catch (err) {
        setSearchResults([])
        setSearchError(err.response?.data?.message || 'Gagal mencari lagu. Silakan coba lagi.')
      } finally {
        setSearching(false)
      }
    }, 350)
  }

  const handleRequest = async (track) => {
    setRequestError('')
    setRequestSuccess('')
    setRequestingId(track.video_id)
    try {
      const { data } = await api.post('/requests', { video_id: track.video_id })
      const status = data?.data?.status
      setRequestSuccess(
        status === 'APPROVED'
          ? `"${track.title}" disetujui dan langsung masuk antrean!`
          : `"${track.title}" berhasil diajukan (${status}).`
      )
      await fetchQuotaAndRequests()
      setTimeout(() => setRequestSuccess(''), 5000)
    } catch (err) {
      setRequestError(err.response?.data?.message || 'Gagal mengirim request.')
      await fetchQuotaAndRequests()
      setTimeout(() => setRequestError(''), 6000)
    } finally {
      setRequestingId(null)
    }
  }

  const handleCancelRequest = async (requestId) => {
    setCancellingId(requestId)
    setRequestError('')
    try {
      await api.delete(`/requests/${requestId}`)
      await fetchQuotaAndRequests()
    } catch (err) {
      setRequestError(err.response?.data?.message || 'Gagal membatalkan request.')
    } finally {
      setCancellingId(null)
    }
  }

  const handleLogout = async () => {
    await logout()
    navigate('/')
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-950 via-gray-900 to-purple-950 text-white">
      <header className="sticky top-0 z-50 bg-gray-950/85 backdrop-blur-xl border-b border-white/10 px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-violet-500 to-fuchsia-600 flex items-center justify-center">
            <Music2 className="w-4 h-4 text-white" />
          </div>
          <div>
            <span className="font-bold text-white">PrimaMusic</span>
            <span className="hidden sm:inline ml-2 text-xs text-gray-400">Campus Music Request</span>
          </div>
        </div>

        <div className="flex items-center gap-2 sm:gap-3">
          {user ? (
            <>
              <span className="text-xs sm:text-sm text-gray-300 hidden sm:inline">
                {user.name} {user.student_id ? `(${user.student_id})` : ''}
              </span>
              {user.role === 'ADMIN' && (
                <>
                  <Link
                    to="/admin"
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-violet-600/20 hover:bg-violet-600/40 text-violet-200 text-xs font-medium border border-violet-500/30 transition-colors"
                  >
                    <Shield className="w-3.5 h-3.5" />
                    Admin
                  </Link>
                  <Link
                    to="/player"
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-fuchsia-600/20 hover:bg-fuchsia-600/40 text-fuchsia-200 text-xs font-medium border border-fuchsia-500/30 transition-colors"
                  >
                    <PlaySquare className="w-3.5 h-3.5" />
                    Player
                  </Link>
                </>
              )}
              <button
                onClick={handleLogout}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg hover:bg-white/10 text-gray-300 hover:text-white text-xs transition-colors"
                title="Logout"
              >
                <LogOut className="w-4 h-4" />
                <span className="hidden sm:inline">Logout</span>
              </button>
            </>
          ) : (
            <>
              <Link
                to="/login"
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white text-xs font-medium transition-colors"
              >
                <LogIn className="w-3.5 h-3.5" />
                Masuk
              </Link>
              <Link
                to="/register"
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-gradient-to-r from-violet-600 to-fuchsia-600 hover:from-violet-500 hover:to-fuchsia-500 text-white text-xs font-semibold transition-all"
              >
                <UserPlus className="w-3.5 h-3.5" />
                Daftar Mahasiswa
              </Link>
            </>
          )}
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 sm:px-6 pb-20 pt-6 space-y-6">
        {/* Real-time in-app notifications */}
        {notifications.length > 0 && (
          <div className="space-y-2">
            {notifications.map((n) => (
              <div
                key={n.id}
                className="px-4 py-2.5 rounded-xl bg-violet-500/15 border border-violet-500/30 text-violet-100 text-xs sm:text-sm flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <Bell className="w-4 h-4 text-violet-300 flex-shrink-0" />
                  <span className="truncate">
                    <strong>{n.track?.title || 'Request'}</strong>: {NOTIF_LABELS[n.status] || n.status}
                    {n.moderation_reason ? ` (${n.moderation_reason})` : ''}
                  </span>
                </div>
                <button
                  onClick={() => dismissNotification(n.id)}
                  className="text-gray-400 hover:text-white flex-shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        )}

        {/* Feedback banners */}
        {requestSuccess && (
          <div className="px-4 py-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-sm">
            ✓ {requestSuccess}
          </div>
        )}
        {requestError && (
          <div className="px-4 py-3 rounded-xl bg-red-500/10 border border-red-500/30 text-red-400 text-sm">
            ✗ {requestError}
          </div>
        )}

        <NowPlayingHero playerState={playerState} />

        <QuotaBanner quota={quota} isLoggedIn={Boolean(user)} />

        {/* Search */}
        <div className="space-y-3">
          <SearchBar value={query} onChange={handleSearch} />
          {searchError && (
            <div className="px-4 py-2.5 rounded-xl bg-red-500/10 border border-red-500/30 text-red-400 text-xs sm:text-sm">
              {searchError}
            </div>
          )}
          {query.trim().length >= 2 && (
            <SearchResults
              results={searchResults}
              searching={searching}
              onRequest={handleRequest}
              requestingId={requestingId}
              requestDisabled={quota ? !quota.request_open : false}
            />
          )}
        </div>

        {/* Public Live Queue + Personal Request History */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <PublicQueueList queue={queue} />
          <MyRequests
            requests={myRequests}
            onCancel={handleCancelRequest}
            cancellingId={cancellingId}
          />
        </div>
      </main>
    </div>
  )
}
