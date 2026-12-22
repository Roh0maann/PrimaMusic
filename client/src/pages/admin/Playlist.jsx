import { useState, useEffect, useCallback } from 'react'
import { Trash2 } from 'lucide-react'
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
      <div className="space-y-6">
        {feedback && (
          <div className="px-5 py-3.5 rounded-[var(--radius-cards-sm)] bg-[var(--color-mint-wash)] text-[var(--text-ink)] text-[14px]">
            {feedback}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-5 space-y-4">
            <h1 className="pm-heading">Tambah Lagu Cadangan</h1>
            <Card className="space-y-4">
              <form onSubmit={handleSearch} className="flex gap-2">
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Cari lagu YouTube..."
                  className="flex-1 bg-[var(--bg-canvas)] border border-[var(--border-hairline)] focus:border-[var(--color-iris-blue)] rounded-[var(--radius-inputs)] px-4 py-2.5 text-[14px] text-[var(--text-ink)] placeholder-[var(--text-fog)] focus:outline-none transition-colors"
                />
                <Button type="submit" size="sm" disabled={searching}>
                  Cari
                </Button>
              </form>

              {searching ? (
                <EmptyState variant="loading" title="Mencari..." />
              ) : results.length > 0 ? (
                <ul className="divide-y divide-[var(--border-hairline)] max-h-80 overflow-y-auto -mx-2">
                  {results.map((t) => (
                    <TrackItem
                      key={t.video_id}
                      track={t}
                      actionSlot={
                        <Button variant="primary" size="sm" onClick={() => handleAdd(t)}>
                          Tambah
                        </Button>
                      }
                    />
                  ))}
                </ul>
              ) : null}
            </Card>
          </div>

          <div className="lg:col-span-7 space-y-4">
            <div className="flex items-baseline justify-between">
              <h2 className="pm-heading">Daftar Campus Playlist</h2>
              <span className="text-[13px] font-medium px-3 py-1 rounded-[var(--radius-tags)] bg-[var(--color-lavender-wash)] text-[var(--text-ink)]">
                {playlist.length} lagu
              </span>
            </div>

            <Card padding="p-4 sm:p-6" className="overflow-hidden">
              {loading ? (
                <EmptyState variant="loading" title="Memuat playlist..." />
              ) : error ? (
                <EmptyState variant="error" title="Gagal memuat" description={error} onRetry={fetchPlaylist} />
              ) : playlist.length === 0 ? (
                <EmptyState variant="empty" title="Campus Playlist kosong" />
              ) : (
                <div className="divide-y divide-[var(--border-hairline)]">
                  {playlist.map((item) => (
                    <div key={item._id} className="py-3.5 px-2 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-[15px] font-medium text-[var(--text-ink)] pm-line-clamp-2">
                          {item.track_id?.title}
                        </p>
                        <p className="text-[13px] text-[var(--text-graphite)] truncate mt-0.5">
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
                          className="w-8 h-8 flex items-center justify-center rounded-[var(--radius-pill)] hover:bg-[var(--status-danger-bg)] text-[var(--status-danger)] cursor-pointer"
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
      </div>
    </AdminLayout>
  )
}
