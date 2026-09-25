import { useState, useEffect } from 'react'
import { useAuth } from '../context/AuthContext'
import { useSocket } from '../context/SocketContext'
import api from '../services/api'
import NowPlayingHero from '../components/NowPlayingHero'
import SearchBar from '../components/SearchBar'
import SearchResults from '../components/SearchResults'
import MyRequests from '../components/MyRequests'
import { LogOut, Music2 } from 'lucide-react'
import { useNavigate } from 'react-router-dom'

export default function StudentPage() {
  const { user, logout } = useAuth()
  const { nowPlaying } = useSocket()
  const navigate = useNavigate()
  const [query, setQuery] = useState('')
  const [searchResults, setSearchResults] = useState([])
  const [myRequests, setMyRequests] = useState([])
  const [searching, setSearching] = useState(false)
  const [requestError, setRequestError] = useState('')
  const [requestSuccess, setRequestSuccess] = useState('')

  useEffect(() => {
    fetchMyRequests()
  }, [])

  const fetchMyRequests = async () => {
    try {
      const { data } = await api.get('/requests/my')
      setMyRequests(data.data)
    } catch (err) {
      console.error(err)
    }
  }

  const handleSearch = async (q) => {
    setQuery(q)
    if (!q || q.length < 2) { setSearchResults([]); return }
    setSearching(true)
    try {
      const { data } = await api.get(`/tracks/search?q=${encodeURIComponent(q)}`)
      setSearchResults(data.data)
    } catch (err) {
      console.error(err)
    } finally {
      setSearching(false)
    }
  }

  const handleRequest = async (track) => {
    setRequestError('')
    setRequestSuccess('')
    try {
      await api.post('/requests', {
        provider_track_id: track.provider_track_id,
        title: track.title,
        artist: track.artist,
        album: track.album,
        cover: track.cover,
        duration: track.duration,
        explicit: track.explicit,
      })
      setRequestSuccess(`"${track.title}" berhasil di-request!`)
      fetchMyRequests()
      setTimeout(() => setRequestSuccess(''), 4000)
    } catch (err) {
      setRequestError(err.response?.data?.message || 'Gagal mengirim request.')
      setTimeout(() => setRequestError(''), 4000)
    }
  }

  const handleLogout = () => { logout(); navigate('/login') }

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-950 via-gray-900 to-purple-950 text-white">
      {/* Topbar */}
      <header className="sticky top-0 z-50 bg-gray-950/80 backdrop-blur-xl border-b border-white/5 px-4 py-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-violet-500 to-fuchsia-600 flex items-center justify-center">
            <Music2 className="w-4 h-4 text-white" />
          </div>
          <span className="font-bold text-white">PrimaMusic</span>
        </div>
        <div className="flex items-center gap-3">
          <span className="text-sm text-gray-400 hidden sm:block">{user?.name}</span>
          <button onClick={handleLogout} className="p-2 rounded-lg hover:bg-white/10 text-gray-400 hover:text-white transition-colors">
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </header>

      <main className="max-w-2xl mx-auto px-4 pb-20 space-y-6 pt-4">
        {/* Feedback banners */}
        {requestSuccess && (
          <div className="px-4 py-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-sm animate-pulse">
            ✓ {requestSuccess}
          </div>
        )}
        {requestError && (
          <div className="px-4 py-3 rounded-xl bg-red-500/10 border border-red-500/30 text-red-400 text-sm">
            ✗ {requestError}
          </div>
        )}

        {/* Now Playing Hero */}
        <NowPlayingHero track={nowPlaying} />

        {/* Search */}
        <SearchBar value={query} onChange={handleSearch} />
        {query.length >= 2 && (
          <SearchResults results={searchResults} searching={searching} onRequest={handleRequest} />
        )}

        {/* My Requests */}
        <MyRequests requests={myRequests} />
      </main>
    </div>
  )
}
