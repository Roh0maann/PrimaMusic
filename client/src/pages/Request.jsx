import { useState, useRef, useEffect, useCallback } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { TrendingUp } from 'lucide-react'
import api from '../lib/api'
import { useAuth, useSocket } from '../hooks/useSocket'
import { useQuota } from '../hooks/useQuota'
import Layout from '../components/Layout'
import NowPlaying from '../components/NowPlaying'
import QuotaBadge from '../components/QuotaBadge'
import SearchBar from '../components/SearchBar'
import TrackItem from '../components/TrackItem'
import QueueList from '../components/QueueList'
import Toast from '../components/Toast'
import Card from '../components/Card'
import EmptyState from '../components/EmptyState'

const QUICK_MOODS = [
  { label: 'Lo-fi Study', query: 'lofi hip hop study beats', bg: 'var(--color-lavender-wash)' },
  { label: 'Acoustic Indie', query: 'indie indonesia akustik', bg: 'var(--color-mint-wash)' },
  { label: 'Pop Indonesia', query: 'lagu pop indonesia hits', bg: 'var(--color-powder-blue)' },
  { label: 'Jazz Santai', query: 'jazz instrumental coffee', bg: 'var(--color-solar-wash)' },
]

export default function RequestPage() {
  const { user } = useAuth()
  const {
    playerState,
    queue,
    queueLoading,
    queueError,
    notifications,
    dismissNotification,
    refreshPublicState,
  } = useSocket()
  const { quota, refreshQuota } = useQuota(user)
  const [searchParams] = useSearchParams()
  const initialQuery = searchParams.get('q') || ''

  const [query, setQuery] = useState(initialQuery)
  const [searchResults, setSearchResults] = useState([])
  const [searching, setSearching] = useState(false)
  const [searchError, setSearchError] = useState('')
  const [requestingId, setRequestingId] = useState(null)
  const [feedback, setFeedback] = useState({ type: '', text: '' })
  const [recommendations, setRecommendations] = useState([])
  const debounceRef = useRef(null)
  const requestLockRef = useRef(false)

  useEffect(() => {
    api
      .get('/music/recommendations?limit=6')
      .then(({ data }) => setRecommendations(data?.data || []))
      .catch(() => setRecommendations([]))
  }, [])

  const runSearch = useCallback(async (rawTerm) => {
    const clean = rawTerm.trim()
    if (clean.length < 2) {
      setSearchResults([])
      setSearching(false)
      return
    }
    setSearching(true)
    setSearchError('')
    try {
      const { data } = await api.get(`/music/search?q=${encodeURIComponent(clean)}`)
      setSearchResults(data?.data || [])
    } catch (err) {
      setSearchResults([])
      setSearchError(err.response?.data?.message || 'Gagal mencari lagu di YouTube.')
    } finally {
      setSearching(false)
    }
  }, [])

  useEffect(() => {
    if (initialQuery.trim().length >= 2) {
      runSearch(initialQuery)
    }
  }, [initialQuery, runSearch])

  const handleSearchChange = (q) => {
    setQuery(q)
    setSearchError('')
    if (debounceRef.current) clearTimeout(debounceRef.current)
    if (!q || q.trim().length < 2) {
      setSearchResults([])
      setSearching(false)
      return
    }
    setSearching(true)
    debounceRef.current = setTimeout(() => runSearch(q), 350)
  }

  const handleMoodClick = (term) => {
    setQuery(term)
    setSearchError('')
    if (debounceRef.current) clearTimeout(debounceRef.current)
    runSearch(term)
  }

  const handleRequest = async (track) => {
    if (requestLockRef.current) return
    requestLockRef.current = true
    setFeedback({ type: '', text: '' })
    setRequestingId(track.video_id)
    try {
      const { data } = await api.post('/requests', { video_id: track.video_id })
      const status = data?.data?.status
      setFeedback({
        type: 'success',
        text:
          status === 'APPROVED'
            ? `"${track.title}" disetujui dan langsung masuk antrean.`
            : `"${track.title}" berhasil diajukan (${status}).`,
      })
      await refreshQuota()
      setTimeout(() => setFeedback({ type: '', text: '' }), 5000)
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err.response?.data?.message || 'Gagal mengirim request.',
      })
      await refreshQuota()
      setTimeout(() => setFeedback({ type: '', text: '' }), 6000)
    } finally {
      requestLockRef.current = false
      setRequestingId(null)
    }
  }

  return (
    <Layout>
      <div className="space-y-6 sm:space-y-10">
        <div className="space-y-2">
          <h1 className="pm-heading-lg">Ajukan Lagu & Antrean</h1>
          <p className="text-[16px] text-[var(--text-graphite)]">
            Cari lagu dari YouTube, kirim ke antrean speaker kampus, dan pantau giliran pemutaran.
          </p>
        </div>

        <Toast notifications={notifications} onDismiss={dismissNotification} />

        {feedback.text && (
          <div
            className={`px-6 py-4 rounded-[var(--radius-cards-sm)] text-[15px] font-medium ${
              feedback.type === 'error'
                ? 'bg-[var(--status-danger-bg)] text-[var(--status-danger)]'
                : 'bg-[var(--color-mint-wash)] text-[var(--text-ink)]'
            }`}
          >
            {feedback.text}
          </div>
        )}

        {/* Live Now Playing Card — only renders when music is LIVE or PAUSED */}
        <NowPlaying playerState={playerState} showWhenIdle={false} />

        <div className="space-y-4">
          <SearchBar value={query} onChange={handleSearchChange} />

          <div className="flex flex-wrap items-center gap-2">
            {QUICK_MOODS.map((m) => (
              <button
                key={m.label}
                type="button"
                onClick={() => handleMoodClick(m.query)}
                style={{ backgroundColor: m.bg }}
                className="px-4 py-1.5 rounded-[var(--radius-tags)] text-[13px] font-medium text-[var(--text-ink)] hover:opacity-85 transition-opacity cursor-pointer"
              >
                {m.label}
              </button>
            ))}
          </div>

          <QuotaBadge quota={quota} isLoggedIn={Boolean(user)} />

          {query.trim().length >= 2 && (
            <Card padding="p-0" className="overflow-hidden border border-[var(--border-hairline)]">
              <div className="px-6 py-4 border-b border-[var(--border-hairline)] flex items-center justify-between">
                <p className="text-[14px] text-[var(--text-graphite)]">
                  {searching
                    ? 'Mencari di YouTube...'
                    : `${searchResults.length} hasil ditemukan`}
                </p>
                <Link
                  to="/my-requests"
                  className="text-[14px] font-medium text-[var(--color-iris-blue)] hover:underline"
                >
                  Request Saya →
                </Link>
              </div>

              {searching ? (
                <EmptyState variant="loading" title="Mencari lagu di YouTube..." />
              ) : searchError ? (
                <EmptyState
                  variant="error"
                  title="Pencarian gagal"
                  description={searchError}
                  onRetry={() => runSearch(query)}
                />
              ) : searchResults.length === 0 ? (
                <EmptyState
                  variant="empty"
                  title="Lagu tidak ditemukan"
                  description="Coba kata kunci judul lagu atau nama channel lain."
                />
              ) : (
                <ul className="divide-y divide-[var(--border-hairline)] max-h-96 overflow-y-auto">
                  {searchResults.map((track) => (
                    <TrackItem
                      key={track.video_id}
                      track={track}
                      onRequest={handleRequest}
                      requesting={requestingId === track.video_id}
                      disabled={(quota ? !quota.request_open : false) || Boolean(requestingId)}
                    />
                  ))}
                </ul>
              )}
            </Card>
          )}
        </div>

        <QueueList
          queue={queue}
          loading={queueLoading}
          error={queueError}
          onRetry={refreshPublicState}
        />

        {recommendations.length > 0 && (
          <Card padding="p-0" className="overflow-hidden border border-[var(--border-hairline)]">
            <div className="px-6 py-4 border-b border-[var(--border-hairline)] flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-[var(--color-iris-blue)]" />
                <h2 className="text-[16px] font-medium text-[var(--text-ink)]">
                  Sering Diputar di Kampus
                </h2>
              </div>
              <span className="text-[12px] px-2.5 py-0.5 rounded-[var(--radius-tags)] bg-[var(--color-powder-blue)] text-[var(--text-ink)] font-medium">
                Top {recommendations.length}
              </span>
            </div>

            <ul className="divide-y divide-[var(--border-hairline)]">
              {recommendations.map((track) => (
                <TrackItem
                  key={track.video_id}
                  track={{
                    ...track,
                    channel: `${track.channel} · Diputar ${track.play_count}×`,
                  }}
                  onRequest={handleRequest}
                  requesting={requestingId === track.video_id}
                  disabled={(quota ? !quota.request_open : false) || Boolean(requestingId)}
                />
              ))}
            </ul>
          </Card>
        )}
      </div>
    </Layout>
  )
}
