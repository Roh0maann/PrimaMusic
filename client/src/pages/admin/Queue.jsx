import { useState } from 'react'
import { ArrowUp, ArrowDown, Zap, Trash2 } from 'lucide-react'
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
      <div className="space-y-6">
        {feedback.text && (
          <div
            className={`px-5 py-3.5 rounded-[var(--radius-cards-sm)] text-[14px] ${
              feedback.type === 'error'
                ? 'bg-[var(--status-danger-bg)] text-[var(--status-danger)]'
                : 'bg-[var(--color-mint-wash)] text-[var(--text-ink)]'
            }`}
          >
            {feedback.text}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-7 space-y-4">
            <div className="flex items-baseline justify-between">
              <h1 className="pm-heading">Kelola Antrean</h1>
              <span className="text-[13px] font-medium px-3 py-1 rounded-[var(--radius-tags)] bg-[var(--color-powder-blue)] text-[var(--text-ink)]">
                {queue.length} lagu
              </span>
            </div>

            <Card padding="p-4 sm:p-6" className="overflow-hidden">
              {queueLoading ? (
                <EmptyState variant="loading" title="Memuat antrean..." />
              ) : queueError ? (
                <EmptyState variant="error" title="Gagal memuat" description={queueError} onRetry={refreshPublicState} />
              ) : queue.length === 0 ? (
                <EmptyState variant="empty" title="Antrean kosong" />
              ) : (
                <div className="divide-y divide-[var(--border-hairline)]">
                  {queue.map((item, idx) => (
                    <div
                      key={item._id}
                      draggable
                      onDragStart={() => setDragIdx(idx)}
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={() => handleDrop(idx)}
                      className="py-3 px-2 rounded-[var(--radius-cards-sm)] hover:bg-[var(--bg-hover)] flex items-center gap-3 cursor-grab transition-colors"
                    >
                      <span className="text-[13px] font-medium font-mono text-[var(--text-fog)] w-5 text-center flex-shrink-0">
                        {idx + 1}
                      </span>
                      {item.track_id?.thumbnail && (
                        <img
                          src={item.track_id.thumbnail}
                          alt=""
                          className="w-12 h-12 rounded-[14px] object-cover flex-shrink-0 bg-[var(--bg-subtle)]"
                        />
                      )}
                      <div className="flex-1 min-w-0">
                        <p className="text-[15px] font-medium text-[var(--text-ink)] pm-line-clamp-2">
                          {item.track_id?.title}
                        </p>
                        <p className="text-[13px] text-[var(--text-graphite)] truncate">
                          {item.track_id?.channel}
                        </p>
                      </div>
                      <div className="flex items-center gap-1 flex-shrink-0">
                        <button
                          onClick={() => handleAction(item._id, 'play_next')}
                          title="Play Next"
                          className="w-8 h-8 flex items-center justify-center rounded-[var(--radius-pill)] hover:bg-[var(--color-powder-blue)] text-[var(--color-iris-blue)] cursor-pointer"
                        >
                          <Zap className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleAction(item._id, 'move_up')}
                          title="Naik"
                          disabled={idx === 0}
                          className="w-8 h-8 flex items-center justify-center rounded-[var(--radius-pill)] hover:bg-[var(--bg-hover)] text-[var(--text-ink)] disabled:opacity-25 cursor-pointer"
                        >
                          <ArrowUp className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleAction(item._id, 'move_down')}
                          title="Turun"
                          disabled={idx === queue.length - 1}
                          className="w-8 h-8 flex items-center justify-center rounded-[var(--radius-pill)] hover:bg-[var(--bg-hover)] text-[var(--text-ink)] disabled:opacity-25 cursor-pointer"
                        >
                          <ArrowDown className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleRemove(item._id)}
                          title="Hapus"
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

          <div className="lg:col-span-5 space-y-4">
            <h2 className="pm-heading">Tambah Lagu Manual</h2>
            <Card className="space-y-4">
              <form onSubmit={handleSearch} className="flex gap-2">
                <input
                  type="text"
                  value={manualQuery}
                  onChange={(e) => setManualQuery(e.target.value)}
                  placeholder="Cari lagu YouTube..."
                  className="flex-1 bg-[var(--bg-canvas)] border border-[var(--border-hairline)] focus:border-[var(--color-iris-blue)] rounded-[var(--radius-inputs)] px-4 py-2.5 text-[14px] text-[var(--text-ink)] placeholder-[var(--text-fog)] focus:outline-none transition-colors"
                />
                <Button type="submit" size="sm" disabled={searching}>
                  Cari
                </Button>
              </form>

              {searching ? (
                <EmptyState variant="loading" title="Mencari..." />
              ) : manualResults.length > 0 ? (
                <ul className="divide-y divide-[var(--border-hairline)] max-h-80 overflow-y-auto -mx-2">
                  {manualResults.map((t) => (
                    <TrackItem
                      key={t.video_id}
                      track={t}
                      actionSlot={
                        <Button variant="primary" size="sm" onClick={() => handleManualAdd(t)}>
                          Tambah
                        </Button>
                      }
                    />
                  ))}
                </ul>
              ) : null}
            </Card>
          </div>
        </div>
      </div>
    </AdminLayout>
  )
}
