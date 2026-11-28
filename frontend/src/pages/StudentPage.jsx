import { useState, useEffect } from 'react'
import { useAuth } from '../context/AuthContext'
import { useSocket } from '../context/SocketContext'
import api from '../services/api'
import {
  Home,
  Search,
  ListMusic,
  PlusCircle,
  Heart,
  Clock,
  Music,
  LogOut,
  Sparkles,
  Moon,
  Sun,
  Play,
  Pause,
  SkipBack,
  SkipForward,
  Volume2,
} from 'lucide-react'
import { useNavigate } from 'react-router-dom'

const POPULAR_SONGS = [
  {
    provider_track_id: 'pop-1',
    title: 'Golden Hour',
    artist: 'JVKE',
    album: 'this is what ____ feels like',
    duration: 209,
    durationLabel: '3:29',
    explicit: false,
    blue: true,
  },
  {
    provider_track_id: 'pop-2',
    title: 'Night Changes',
    artist: 'One Direction',
    album: 'FOUR',
    duration: 240,
    durationLabel: '4:00',
    explicit: false,
    blue: false,
  },
  {
    provider_track_id: 'pop-3',
    title: 'Until I Found You',
    artist: 'Stephen Sanchez',
    album: 'Angel Face',
    duration: 177,
    durationLabel: '2:57',
    explicit: false,
    blue: true,
  },
  {
    provider_track_id: 'pop-4',
    title: 'Perfect',
    artist: 'Ed Sheeran',
    album: '÷ (Divide)',
    duration: 263,
    durationLabel: '4:23',
    explicit: false,
    blue: true,
  },
  {
    provider_track_id: 'pop-5',
    title: 'Blue',
    artist: 'Yung Kai',
    album: 'Single',
    duration: 195,
    durationLabel: '3:15',
    explicit: false,
    blue: false,
  },
  {
    provider_track_id: 'pop-6',
    title: 'Satu Bulan',
    artist: 'Bernadya',
    album: 'Terlintas',
    duration: 187,
    durationLabel: '3:07',
    explicit: false,
    blue: true,
  },
  {
    provider_track_id: 'pop-7',
    title: 'Sial',
    artist: 'Mahalini',
    album: 'fábula',
    duration: 243,
    durationLabel: '4:03',
    explicit: false,
    blue: true,
  },
  {
    provider_track_id: 'pop-8',
    title: 'Hati-Hati di Jalan',
    artist: 'Tulus',
    album: 'Manusia',
    duration: 242,
    durationLabel: '4:02',
    explicit: false,
    blue: false,
  },
]

export default function StudentPage() {
  const { user, logout } = useAuth()
  const { nowPlaying, queue } = useSocket()
  const navigate = useNavigate()

  const [activeNav, setActiveNav] = useState('home')
  const [query, setQuery] = useState('')
  const [searchResults, setSearchResults] = useState([])
  const [myRequests, setMyRequests] = useState([])
  const [searching, setSearching] = useState(false)
  const [requestError, setRequestError] = useState('')
  const [requestSuccess, setRequestSuccess] = useState('')
  const [isPlayingDemo, setIsPlayingDemo] = useState(false)

  useEffect(() => {
    fetchMyRequests()
  }, [])

  const fetchMyRequests = async () => {
    try {
      const { data } = await api.get('/requests/my')
      setMyRequests(data.data || [])
    } catch (err) {
      console.error(err)
    }
  }

  const handleSearch = async (q) => {
    setQuery(q)
    if (!q || q.length < 2) {
      setSearchResults([])
      return
    }
    setSearching(true)
    try {
      const { data } = await api.get(`/tracks/search?q=${encodeURIComponent(q)}`)
      setSearchResults(data.data || [])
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
        provider_track_id: track.provider_track_id || track.id,
        title: track.title,
        artist: track.artist,
        album: track.album || 'Single',
        cover: track.cover || '',
        duration: track.duration || 210,
        explicit: Boolean(track.explicit),
      })
      setRequestSuccess(`"${track.title}" berhasil di-request!`)
      fetchMyRequests()
      setTimeout(() => setRequestSuccess(''), 4000)
    } catch (err) {
      setRequestError(err.response?.data?.message || 'Gagal mengirim request.')
      setTimeout(() => setRequestError(''), 4000)
    }
  }

  const handleLogout = () => {
    logout()
    navigate('/login')
  }

  const formatDuration = (sec) => {
    if (!sec) return '3:30'
    if (typeof sec === 'string' && sec.includes(':')) return sec
    const m = Math.floor(sec / 60)
    const s = String(sec % 60).padStart(2, '0')
    return `${m}:${s}`
  }

  const displayedQueue = (queue && queue.length > 0 ? queue : myRequests).slice(0, 5)
  const approvedCount = myRequests.filter(
    (r) => r.status === 'APPROVED' || r.status === 'QUEUED'
  ).length
  const pendingCount = myRequests.filter((r) => r.status === 'PENDING').length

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
              onClick={() => setActiveNav('home')}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl font-medium transition-colors ${
                activeNav === 'home'
                  ? 'bg-[#0066FF] text-white shadow-sm'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <Home className="w-4 h-4" />
              Home
            </button>
            <button
              onClick={() => {
                setActiveNav('search')
                document.getElementById('student-search-input')?.focus()
              }}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl font-medium transition-colors ${
                activeNav === 'search'
                  ? 'bg-[#0066FF] text-white shadow-sm'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <Search className="w-4 h-4" />
              Search Music
            </button>
            <button
              onClick={() => {
                setActiveNav('queue')
                document.getElementById('song-queue-section')?.scrollIntoView({ behavior: 'smooth' })
              }}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl font-medium transition-colors ${
                activeNav === 'queue'
                  ? 'bg-[#0066FF] text-white shadow-sm'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <ListMusic className="w-4 h-4" />
              Song Queue
            </button>
            <button
              onClick={() => {
                setActiveNav('requests')
                document.getElementById('song-queue-section')?.scrollIntoView({ behavior: 'smooth' })
              }}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl font-medium transition-colors ${
                activeNav === 'requests'
                  ? 'bg-[#0066FF] text-white shadow-sm'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <PlusCircle className="w-4 h-4" />
              My Requests
            </button>
          </nav>

          <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider px-3 mt-6 mb-2">
            Your Music
          </p>
          <nav className="space-y-1 text-sm">
            <button
              onClick={() => setActiveNav('favorites')}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl font-medium transition-colors ${
                activeNav === 'favorites'
                  ? 'bg-[#0066FF] text-white shadow-sm'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <Heart className="w-4 h-4" />
              Favorites
            </button>
            <button
              onClick={() => setActiveNav('recent')}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl font-medium transition-colors ${
                activeNav === 'recent'
                  ? 'bg-[#0066FF] text-white shadow-sm'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <Clock className="w-4 h-4" />
              Recently Played
            </button>
          </nav>
        </div>

        <div className="space-y-3">
          <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4">
            <p className="text-xs font-bold text-slate-900">Want to hear your song?</p>
            <p className="text-[11px] text-slate-500 mt-1 mb-3 leading-relaxed">
              Request your favorite track and let the operator add it to the queue.
            </p>
            <button
              onClick={() => document.getElementById('student-search-input')?.focus()}
              className="w-full bg-[#0066FF] hover:bg-blue-700 text-white text-xs font-semibold py-2.5 rounded-xl transition-colors"
            >
              Request a Song
            </button>
          </div>

          <button
            onClick={handleLogout}
            className="w-full flex items-center justify-center gap-2 text-xs font-medium text-slate-500 hover:text-red-600 py-2 rounded-xl hover:bg-red-50 transition-colors"
          >
            <LogOut className="w-3.5 h-3.5" />
            Keluar ({user?.name || 'Student'})
          </button>
        </div>
      </aside>

      {/* Konten Utama */}
      <main className="flex-1 p-5 md:p-8 max-w-6xl mx-auto space-y-7">
        <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-xl font-bold text-slate-900">
              Good afternoon, {user?.name || 'Student'}
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Find your vibe. Request a song. Enjoy your moment.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <div className="relative flex-1 sm:w-72">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                id="student-search-input"
                type="text"
                value={query}
                onChange={(e) => handleSearch(e.target.value)}
                placeholder="Search songs or artists..."
                className="w-full bg-white border border-slate-200 rounded-xl pl-9 pr-4 py-2 text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0066FF]/20 focus:border-[#0066FF]"
              />
            </div>

            <div className="w-9 h-9 rounded-full bg-blue-100 text-[#0066FF] font-bold text-xs flex items-center justify-center shrink-0">
              {(user?.name || 'ST').slice(0, 2).toUpperCase()}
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

        {requestSuccess && (
          <div className="px-4 py-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-medium">
            ✓ {requestSuccess}
          </div>
        )}
        {requestError && (
          <div className="px-4 py-3 rounded-xl bg-red-50 border border-red-200 text-red-600 text-xs font-medium">
            ✗ {requestError}
          </div>
        )}

        {query.length >= 2 && (
          <section className="bg-white border border-slate-200 rounded-2xl p-5">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-sm font-bold text-slate-900">
                Hasil pencarian untuk "{query}"
              </h2>
              {searching && (
                <span className="text-xs text-[#0066FF] font-medium">Mencari...</span>
              )}
            </div>

            {!searching && searchResults.length === 0 ? (
              <p className="text-xs text-slate-500 py-4 text-center">
                Lagu tidak ditemukan. Coba kata kunci lain.
              </p>
            ) : (
              <div className="divide-y divide-slate-100">
                {searchResults.map((track, idx) => (
                  <div
                    key={track.provider_track_id || idx}
                    className="py-3 flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      {track.cover ? (
                        <img
                          src={track.cover}
                          alt={track.title}
                          className="w-10 h-10 rounded-lg object-cover shrink-0"
                        />
                      ) : (
                        <div className="w-10 h-10 rounded-lg bg-[#0066FF] text-white flex items-center justify-center shrink-0">
                          <Music className="w-4 h-4" />
                        </div>
                      )}
                      <div className="truncate">
                        <p className="text-xs font-semibold text-slate-900 truncate">
                          {track.title}
                        </p>
                        <p className="text-[11px] text-slate-500 truncate">
                          {track.artist} {track.album ? `• ${track.album}` : ''}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-3 shrink-0">
                      <span className="text-[11px] text-slate-400">
                        {formatDuration(track.duration)}
                      </span>
                      <button
                        onClick={() => handleRequest(track)}
                        className="text-xs font-semibold text-[#0066FF] bg-blue-50 hover:bg-[#0066FF] hover:text-white border border-blue-200 px-3 py-1.5 rounded-lg transition-colors"
                      >
                        + Request
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        {/* Hero Banner Biru */}
        <section className="bg-[#0066FF] text-white rounded-2xl p-7 md:p-9 flex items-center justify-between shadow-sm">
          <div className="max-w-lg">
            <span className="text-[11px] uppercase tracking-wider font-semibold text-blue-200">
              Student Music Space
            </span>
            <h2 className="text-2xl md:text-3xl font-bold mt-1.5 tracking-tight">
              Your music, your moment.
            </h2>
            <p className="text-xs md:text-sm text-blue-100 mt-2 leading-relaxed">
              Request your favorite song and let the music fill the room.
            </p>
            <div className="flex flex-wrap gap-3 mt-5">
              <button
                onClick={() => document.getElementById('student-search-input')?.focus()}
                className="bg-white text-[#0066FF] hover:bg-blue-50 px-4 py-2 rounded-xl text-xs font-semibold transition-colors"
              >
                + Request a Song
              </button>
              <button
                onClick={() =>
                  document.getElementById('song-queue-section')?.scrollIntoView({ behavior: 'smooth' })
                }
                className="border border-blue-300/70 hover:bg-blue-600 text-white px-4 py-2 rounded-xl text-xs font-medium transition-colors"
              >
                View Queue ↗
              </button>
            </div>
          </div>

          <div className="hidden sm:flex w-24 h-24 rounded-2xl bg-white/10 items-center justify-center">
            <Music className="w-12 h-12 text-white" />
          </div>
        </section>

        {/* Popular Songs Grid */}
        <section>
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-base font-bold text-slate-900">Popular songs</h3>
            <button
              onClick={() => document.getElementById('student-search-input')?.focus()}
              className="text-xs text-slate-500 hover:text-[#0066FF] font-medium"
            >
              Browse all ↗
            </button>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {POPULAR_SONGS.map((song) => (
              <div
                key={song.provider_track_id}
                className="bg-white border border-slate-200 rounded-2xl p-3.5 hover:shadow-sm transition-shadow"
              >
                <div
                  className={`aspect-square rounded-xl flex items-center justify-center mb-3 ${
                    song.blue
                      ? 'bg-[#0066FF] text-white'
                      : 'bg-slate-100 text-[#0066FF]'
                  }`}
                >
                  {song.blue ? (
                    <Sparkles className="w-8 h-8" />
                  ) : (
                    <Moon className="w-8 h-8" />
                  )}
                </div>

                <p className="font-semibold text-sm text-slate-900 truncate">
                  {song.title}
                </p>
                <p className="text-xs text-slate-500 truncate mt-0.5">
                  {song.artist}
                </p>

                <div className="flex items-center justify-between mt-3 pt-2 border-t border-slate-100">
                  <span className="text-[11px] text-slate-400">
                    {song.durationLabel}
                  </span>
                  <button
                    onClick={() => handleRequest(song)}
                    className="text-xs font-semibold text-[#0066FF] bg-blue-50 hover:bg-[#0066FF] hover:text-white border border-blue-200 px-2.5 py-1 rounded-lg transition-colors"
                  >
                    + Request
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Bottom Section: Song Queue & My Request Activity */}
        <section id="song-queue-section" className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 bg-white border border-slate-200 rounded-2xl p-5">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-bold text-sm text-slate-900">Song queue</h3>
              <button
                onClick={() => document.getElementById('student-search-input')?.focus()}
                className="text-xs text-[#0066FF] font-medium hover:underline"
              >
                Request a song ↗
              </button>
            </div>

            {displayedQueue.length === 0 ? (
              <p className="text-xs text-slate-400 py-8 text-center">
                Belum ada lagu di antrean saat ini. Klik "+ Request" pada lagu di atas!
              </p>
            ) : (
              <div className="space-y-3">
                {displayedQueue.map((item, idx) => {
                  const status = (item.status || 'PENDING').toUpperCase()
                  const badgeStyle =
                    status === 'PLAYING'
                      ? 'bg-[#0066FF] text-white'
                      : status === 'APPROVED' || status === 'QUEUED'
                      ? 'bg-blue-50 text-[#0066FF] border border-blue-200'
                      : status === 'REJECTED'
                      ? 'bg-red-50 text-red-600'
                      : 'bg-slate-100 text-slate-600'

                  return (
                    <div
                      key={item._id || item.id || idx}
                      className="flex items-center justify-between p-3 rounded-xl border border-slate-100 hover:bg-slate-50/70"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-10 h-10 rounded-xl bg-[#0066FF] text-white flex items-center justify-center shrink-0">
                          <Sun className="w-4 h-4" />
                        </div>
                        <div className="truncate">
                          <p className="text-xs font-semibold text-slate-900 truncate">
                            {item.title}
                          </p>
                          <p className="text-[11px] text-slate-500 truncate">
                            {item.artist} • Student request
                          </p>
                        </div>
                      </div>

                      <span
                        className={`text-[11px] px-3 py-1 rounded-full font-semibold shrink-0 ${badgeStyle}`}
                      >
                        {status === 'PENDING' ? 'Waiting' : status}
                      </span>
                    </div>
                  )
                })}
              </div>
            )}
          </div>

          <div className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-col justify-between">
            <div>
              <h3 className="font-bold text-sm text-slate-900 mb-4">
                My request activity
              </h3>
              <div className="grid grid-cols-2 gap-3">
                <div className="bg-slate-50 border border-slate-100 p-3.5 rounded-xl">
                  <p className="text-[11px] text-slate-500">Requests today</p>
                  <p className="text-2xl font-bold text-[#0066FF] mt-1">
                    {myRequests.length}
                  </p>
                </div>
                <div className="bg-slate-50 border border-slate-100 p-3.5 rounded-xl">
                  <p className="text-[11px] text-slate-500">In queue</p>
                  <p className="text-2xl font-bold text-[#0066FF] mt-1">
                    {pendingCount}
                  </p>
                </div>
                <div className="bg-slate-50 border border-slate-100 p-3.5 rounded-xl">
                  <p className="text-[11px] text-slate-500">Approved</p>
                  <p className="text-2xl font-bold text-[#0066FF] mt-1">
                    {approvedCount}
                  </p>
                </div>
                <div className="bg-slate-50 border border-slate-100 p-3.5 rounded-xl">
                  <p className="text-[11px] text-slate-500">Now playing</p>
                  <p className="text-2xl font-bold text-[#0066FF] mt-1">♫</p>
                </div>
              </div>
            </div>

            <p className="text-[11px] text-slate-400 mt-4 leading-relaxed">
              Your requests appear in the shared queue after you submit them.
            </p>
          </div>
        </section>
      </main>

      {/* Bottom Audio Player Bar */}
      <footer className="fixed bottom-0 left-0 right-0 bg-white border-t border-slate-200 px-6 py-3 flex items-center justify-between z-40">
        <div className="flex items-center gap-3 w-1/4 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-[#0066FF] text-white flex items-center justify-center shrink-0">
            <Music className="w-5 h-5" />
          </div>
          <div className="truncate">
            <p className="text-xs font-bold text-slate-900 truncate">
              {nowPlaying?.title || 'Perfect'}
            </p>
            <p className="text-[11px] text-slate-500 truncate">
              {nowPlaying?.artist || 'Ed Sheeran'}
            </p>
          </div>
        </div>

        <div className="flex flex-col items-center w-2/4 max-w-md">
          <div className="flex items-center gap-4 mb-1">
            <button className="text-slate-400 hover:text-slate-700">
              <SkipBack className="w-4 h-4" />
            </button>
            <button
              onClick={() => setIsPlayingDemo(!isPlayingDemo)}
              className="w-8 h-8 rounded-full bg-[#0066FF] hover:bg-blue-700 text-white flex items-center justify-center transition-colors"
            >
              {isPlayingDemo ? (
                <Pause className="w-4 h-4" />
              ) : (
                <Play className="w-4 h-4 ml-0.5" />
              )}
            </button>
            <button className="text-slate-400 hover:text-slate-700">
              <SkipForward className="w-4 h-4" />
            </button>
          </div>
          <div className="w-full flex items-center gap-2 text-[10px] text-slate-400">
            <span>1:47</span>
            <div className="flex-1 h-1 bg-slate-200 rounded-full overflow-hidden">
              <div className="w-2/5 h-full bg-[#0066FF] rounded-full" />
            </div>
            <span>{formatDuration(nowPlaying?.duration || 263)}</span>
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