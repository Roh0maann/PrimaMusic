import { useState } from 'react'
import { ArrowUp, ArrowDown, Zap, Trash2, Search, Plus } from 'lucide-react'
import api from '../../lib/api'
import { useSocket } from '../../hooks/useSocket'
import AdminLayout from './AdminLayout'
import Card from '../../components/Card'
import Button from '../../components/Button'
import EmptyState from '../../components/EmptyState'
import TrackItem from '../../components/TrackItem'

export default function QueueAdmin() {
  const { queue, queueLoading, queueError, refreshPublicState } = useSocket()
  const [dragIdx, setDragIdx] = useState(null)
  const [manualQuery, setManualQuery] = useState('')
  const [manualResults, setManualResults] = useState([])
  const [searching, setSearching] = useState(false)
  const [feedback, setFeedback] = useState({ type: '', text: '' })

  const notify = (type, text) => {
    setFeedback({ type, text })
    setTimeout(() => setFeedback({ type: '', text: '' }), 4500)
  }

  const handleAction = async (id, action) => {
    try {
      await api.patch(`/queue/${id}`, { action })
      await refreshPublicState()
    } catch (err) {
      notify('error', err.response?.data?.message || 'Gagal mengubah urutan antrean.')
    }
  }

  const handleRemove = async (id) => {
    try {
      await api.delete(`/queue/${id}`)
      await refreshPublicState()
      notify('success', 'Lagu dihapus dari antrean.')
    } catch (err) {
      notify('error', err.response?.data?.message || 'Gagal menghapus lagu.')
    }
  }

  const handleDrop = async (dropIdx) => {
    if (dragIdx === null || dragIdx === dropIdx) return
    const items = [...queue]
    const [moved] = items.splice(dragIdx, 1)
    items.splice(dropIdx, 0, moved)
    setDragIdx(null)
    try {
      await api.patch('/queue/reorder', { ordered_ids: items.map((i) => i._id) })
      await refreshPublicState()
    } catch (err) {
      notify('error', err.response?.data?.message || 'Gagal menyimpan urutan baru.')
    }
  }

  const handleSearch = async (e) => {
    e.preventDefault()
    if (manualQuery.trim().length < 2) return
    setSearching(true)
    try {
      const { data } = await api.get(`/music/search?q=${encodeURIComponent(manualQuery.trim())}`)
      setManualResults(data?.data || [])
    } catch (err) {
      notify('error', err.response?.data?.message || 'Pencarian YouTube gagal.')
    } finally {
      setSearching(false)
    }
  }

  const handleManualAdd = async (track) => {
    try {
      await api.post('/queue', { video_id: track.video_id })
      await refreshPublicState()
      notify('success', `"${track.title}" ditambahkan ke antrean.`)
    } catch (err) {
      notify('error', err.response?.data?.message || 'Gagal menambahkan lagu.')
    }
  }

  return (
    <AdminLayout>
      <div className="space-y-5">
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

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <Card padding="p-0" className="lg:col-span-7 overflow-hidden">
            <div className="px-4 py-3.5 border-b border-[var(--border-subtle)] flex items-center justify-between">
              <h1 className="font-semibold text-[var(--text-primary)] text-sm sm:text-base">
                Kelola Antrean (FIFO / Reorder / Play Next)
              </h1>
              <span className="text-xs text-[var(--text-muted)]">{queue.length} lagu</span>
            </div>

            {queueLoading ? (
              <EmptyState variant="loading" title="Memuat antrean..." />
            ) : queueError ? (
              <EmptyState variant="error" title="Gagal memuat" description={queueError} onRetry={refreshPublicState} />
            ) : queue.length === 0 ? (
              <EmptyState variant="empty" title="Antrean kosong" />
            ) : (
              <div className="divide-y divide-[var(--border-subtle)]">
                {queue.map((item, idx) => (
                  <div
                    key={item._id}
                    draggable
                    onDragStart={() => setDragIdx(idx)}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={() => handleDrop(idx)}
                    className="p-3 hover:bg-[var(--bg-surface-hover)] flex items-center gap-2.5 cursor-grab"
                  >
                    <span className="text-xs font-bold text-[var(--accent-primary)] w-5 text-center flex-shrink-0">
                      {idx + 1}
                    </span>
                    {item.track_id?.thumbnail && (
                      <img
                        src={item.track_id.thumbnail}
                        alt=""
                        className="w-10 h-10 rounded-[var(--radius-sm)] object-cover flex-shrink-0"
                      />
                    )}
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-[var(--text-primary)] pm-line-clamp-2">
                        {item.track_id?.title}
                      </p>
                      <p className="text-xs text-[var(--text-muted)] truncate">{item.track_id?.channel}</p>
                    </div>
                    <div className="flex items-center gap-1 flex-shrink-0">
                      <button
                        onClick={() => handleAction(item._id, 'play_next')}
                        title="Play Next"
                        className="pm-touch flex items-center justify-center rounded-[var(--radius-sm)] hover:bg-[var(--accent-soft)] text-[var(--accent-secondary)]"
                      >
                        <Zap className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => handleAction(item._id, 'move_up')}
                        title="Naik"
                        disabled={idx === 0}
                        className="pm-touch flex items-center justify-center rounded-[var(--radius-sm)] hover:bg-[var(--bg-surface)] text-[var(--text-secondary)] disabled:opacity-30"
                      >
                        <ArrowUp className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => handleAction(item._id, 'move_down')}
                        title="Turun"
                        disabled={idx === queue.length - 1}
                        className="pm-touch flex items-center justify-center rounded-[var(--radius-sm)] hover:bg-[var(--bg-surface)] text-[var(--text-secondary)] disabled:opacity-30"
                      >
                        <ArrowDown className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => handleRemove(item._id)}
                        title="Hapus"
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

          <Card className="lg:col-span-5 space-y-4 h-fit">
            <h2 className="font-semibold text-sm sm:text-base text-[var(--text-primary)]">
              Tambah Lagu Manual ke Antrean
            </h2>
            <form onSubmit={handleSearch} className="flex gap-2">
              <input
                type="text"
                value={manualQuery}
                onChange={(e) => setManualQuery(e.target.value)}
                placeholder="Cari lagu YouTube..."
                className="pm-touch flex-1 bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-[var(--radius-md)] px-3 py-2 text-sm text-[var(--text-primary)]"
              />
              <Button type="submit" size="sm" disabled={searching}>
                <Search className="w-4 h-4" /> Cari
              </Button>
            </form>

            {searching ? (
              <EmptyState variant="loading" title="Mencari..." />
            ) : manualResults.length > 0 ? (
              <ul className="divide-y divide-[var(--border-subtle)] max-h-80 overflow-y-auto">
                {manualResults.map((t) => (
                  <TrackItem
                    key={t.video_id}
                    track={t}
                    actionSlot={
                      <Button variant="secondary" size="sm" onClick={() => handleManualAdd(t)}>
                        <Plus className="w-3.5 h-3.5" /> Add
                      </Button>
                    }
                  />
                ))}
              </ul>
            ) : null}
          </Card>
        </div>
      </div>
    </AdminLayout>
  )
}
