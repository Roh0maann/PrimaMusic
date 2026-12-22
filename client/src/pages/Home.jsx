import { useState, useRef } from 'react'
import { Link } from 'react-router-dom'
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

export default function Home() {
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

  const [query, setQuery] = useState('')
  const [searchResults, setSearchResults] = useState([])
  const [searching, setSearching] = useState(false)
  const [searchError, setSearchError] = useState('')
  const [requestingId, setRequestingId] = useState(null)
  const [feedback, setFeedback] = useState({ type: '', text: '' })
  const debounceRef = useRef(null)

  const runSearch = async (rawTerm) => {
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
  }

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

  const handleRequest = async (track) => {
    setFeedback({ type: '', text: '' })
    setRequestingId(track.video_id)
    try {
      const { data } = await api.post('/requests', { video_id: track.video_id })
      const status = data?.data?.status
      setFeedback({
        type: 'success',
        text:
          status === 'APPROVED'
            ? `"${track.title}" disetujui dan langsung masuk antrean!`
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
      setRequestingId(null)
    }
  }

  return (
    <Layout>
      <div className="space-y-5">
        <Toast notifications={notifications} onDismiss={dismissNotification} />

        {feedback.text && (
          <div
            className={`px-4 py-3 rounded-[var(--radius-md)] border text-sm ${
              feedback.type === 'error'
                ? 'bg-[var(--status-danger-bg)] border-[var(--status-danger)]/35 text-[var(--status-danger)]'
                : 'bg-[var(--status-success-bg)] border-[var(--status-success)]/35 text-[var(--status-success)]'
            }`}
          >
            {feedback.text}
          </div>
        )}

        <div>
          <h1 className="text-2xl font-bold">Halo, {user?.name || 'Tamu'}</h1>
          <p className="text-sm text-[var(--text-muted)]">
            Request lagu favoritmu dan nikmati di speaker kampus.
          </p>
        </div>

        <NowPlaying playerState={playerState} />

        <QuotaBadge quota={quota} isLoggedIn={Boolean(user)} />

        <div className="space-y-3">
          <SearchBar value={query} onChange={handleSearchChange} />

          {query.trim().length >= 2 && (
            <Card padding="p-0" className="overflow-hidden">
              <div className="px-4 py-3 border-b border-[var(--border-subtle)] flex items-center justify-between">
                <p className="text-xs text-[var(--text-muted)]">
                  {searching
                    ? 'Mencari di YouTube...'
                    : `${searchResults.length} hasil ditemukan`}
                </p>
                <Link
                  to="/my-requests"
                  className="text-xs text-[var(--accent-secondary)] hover:underline"
                >
                  Lihat Request Saya →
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
                <ul className="divide-y divide-[var(--border-subtle)] max-h-96 overflow-y-auto">
                  {searchResults.map((track) => (
                    <TrackItem
                      key={track.video_id}
                      track={track}
                      onRequest={handleRequest}
                      requesting={requestingId === track.video_id}
                      disabled={quota ? !quota.request_open : false}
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
      </div>
    </Layout>
  )
}
