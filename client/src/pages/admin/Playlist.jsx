import { useState, useEffect, useCallback } from 'react'
import { Search, Plus, Trash2 } from 'lucide-react'
import api from '../../lib/api'
import AdminLayout from './AdminLayout'
import Card from '../../components/Card'
import Button from '../../components/Button'
import EmptyState from '../../components/EmptyState'
import TrackItem from '../../components/TrackItem'

export default function Playlist() {
  const [playlist, setPlaylist] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [query, setQuery] = useState('')
  const [results, setResults] = useState([])
  const [searching, setSearching] = useState(false)
  const [feedback, setFeedback] = useState('')

  const fetchPlaylist = useCallback(async () => {
    setError('')
    try {
      const { data } = await api.get('/admin/playlist')
      setPlaylist(data?.data || [])
    } catch (err) {
      setError(err.response?.data?.message || 'Gagal memuat Campus Playlist.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchPlaylist()
  }, [fetchPlaylist])

  const handleSearch = async (e) => {
    e.preventDefault()
    if (query.trim().length < 2) return
    setSearching(true)
    try {
      const { data } = await api.get(`/music/search?q=${encodeURIComponent(query.trim())}`)
      setResults(data?.data || [])
    } catch (err) {
      setError(err.response?.data?.message || 'Gagal mencari lagu.')
    } finally {
      setSearching(false)
    }
  }

  const handleAdd = async (track) => {
    setFeedback('')
    try {
      await api.post('/admin/playlist', { video_id: track.video_id, active: true })
      setFeedback(`"${track.title}" ditambahkan ke Campus Playlist.`)
      await fetchPlaylist()
    } catch (err) {
      setError(err.response?.data?.message || 'Gagal menambah item playlist.')
    }
  }

  const handleToggle = async (item) => {
    try {
      await api.patch(`/admin/playlist/${item._id}`, { active: !item.active })
      await fetchPlaylist()
    } catch (err) {
      setError(err.response?.data?.message || 'Gagal memperbarui item playlist.')
    }
  }

  const handleDelete = async (id) => {
    try {
      await api.delete(`/admin/playlist/${id}`)
      await fetchPlaylist()
    } catch (err) {
      setError(err.response?.data?.message || 'Gagal menghapus item playlist.')
    }
  }

  return (
    <AdminLayout>
      <div className="space-y-4">
        {feedback && (
          <div className="px-4 py-3 rounded-[var(--radius-md)] bg-[var(--status-success-bg)] border border-[var(--status-success)]/35 text-[var(--status-success)] text-sm">
            {feedback}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <Card className="lg:col-span-5 space-y-4 h-fit">
            <h1 className="font-semibold text-sm sm:text-base text-[var(--text-primary)]">
              Tambah Lagu Cadangan (Campus Playlist)
            </h1>
            <form onSubmit={handleSearch} className="flex gap-2">
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Cari lagu YouTube..."
                className="pm-touch flex-1 bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-[var(--radius-md)] px-3 py-2 text-sm text-[var(--text-primary)]"
              />
              <Button type="submit" size="sm" disabled={searching}>
                <Search className="w-4 h-4" /> Cari
              </Button>
            </form>

            {searching ? (
              <EmptyState variant="loading" title="Mencari..." />
            ) : results.length > 0 ? (
              <ul className="divide-y divide-[var(--border-subtle)] max-h-80 overflow-y-auto">
                {results.map((t) => (
                  <TrackItem
                    key={t.video_id}
                    track={t}
                    actionSlot={
                      <Button variant="secondary" size="sm" onClick={() => handleAdd(t)}>
                        <Plus className="w-3.5 h-3.5" /> Tambah
                      </Button>
                    }
                  />
                ))}
              </ul>
            ) : null}
          </Card>

          <Card padding="p-0" className="lg:col-span-7 overflow-hidden">
            <div className="px-4 py-3.5 border-b border-[var(--border-subtle)] flex items-center justify-between">
              <h2 className="font-semibold text-sm sm:text-base text-[var(--text-primary)]">
                Daftar Campus Playlist
              </h2>
              <span className="text-xs text-[var(--text-muted)]">{playlist.length} lagu</span>
            </div>

            {loading ? (
              <EmptyState variant="loading" title="Memuat playlist..." />
            ) : error ? (
              <EmptyState variant="error" title="Gagal memuat" description={error} onRetry={fetchPlaylist} />
            ) : playlist.length === 0 ? (
              <EmptyState variant="empty" title="Campus Playlist kosong" />
            ) : (
              <div className="divide-y divide-[var(--border-subtle)]">
                {playlist.map((item) => (
                  <div key={item._id} className="p-4 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-[var(--text-primary)] pm-line-clamp-2">
                        {item.track_id?.title}
                      </p>
                      <p className="text-xs text-[var(--text-muted)] truncate mt-0.5">
                        {item.track_id?.channel}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 flex-shrink-0">
                      <Button
                        variant={item.active ? 'primary' : 'secondary'}
                        size="sm"
                        onClick={() => handleToggle(item)}
                      >
                        {item.active ? 'Aktif' : 'Nonaktif'}
                      </Button>
                      <button
                        onClick={() => handleDelete(item._id)}
                        aria-label="Hapus item playlist"
                        className="pm-touch flex items-center justify-center rounded-[var(--radius-sm)] hover:bg-[var(--status-danger-bg)] text-[var(--status-danger)]"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      </div>
    </AdminLayout>
  )
}
