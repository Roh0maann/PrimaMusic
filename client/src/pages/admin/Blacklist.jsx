import { useState, useEffect, useCallback } from 'react'
import { Trash2 } from 'lucide-react'
import api from '../../lib/api'
import AdminLayout from './AdminLayout'
import Card from '../../components/Card'
import Button from '../../components/Button'
import EmptyState from '../../components/EmptyState'

export default function Blacklist() {
  const [blacklists, setBlacklists] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [form, setForm] = useState({ type: 'VIDEO', reference_id: '', name: '', reason: '' })
  const [feedback, setFeedback] = useState('')

  const fetchBlacklists = useCallback(async () => {
    setError('')
    try {
      const { data } = await api.get('/admin/blacklists')
      setBlacklists(data?.data || [])
    } catch (err) {
      setError(err.response?.data?.message || 'Gagal memuat daftar blacklist.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchBlacklists()
  }, [fetchBlacklists])

  const handleSubmit = async (e) => {
    e.preventDefault()
    setFeedback('')
    setError('')
    try {
      await api.post('/admin/blacklists', form)
      setForm({ type: 'VIDEO', reference_id: '', name: '', reason: '' })
      setFeedback('Blacklist berhasil ditambahkan.')
      await fetchBlacklists()
    } catch (err) {
      setError(err.response?.data?.message || 'Gagal menambah blacklist.')
    }
  }

  const handleDelete = async (id) => {
    try {
      await api.delete(`/admin/blacklists/${id}`)
      await fetchBlacklists()
    } catch (err) {
      setError(err.response?.data?.message || 'Gagal menghapus blacklist.')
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
          <Card className="lg:col-span-4 h-fit">
            <form onSubmit={handleSubmit} className="space-y-3">
              <h1 className="font-semibold text-base text-[var(--text-primary)]">
                Tambah Blacklist
              </h1>
              <select
                value={form.type}
                onChange={(e) => setForm({ ...form, type: e.target.value })}
                className="pm-touch w-full bg-[var(--bg-elevated)] border border-[var(--border-subtle)] rounded-[var(--radius-md)] px-3 py-2 text-sm text-[var(--text-primary)]"
              >
                <option value="VIDEO">VIDEO</option>
                <option value="CHANNEL">CHANNEL</option>
                <option value="KEYWORD">KEYWORD</option>
              </select>
              {form.type !== 'KEYWORD' && (
                <input
                  type="text"
                  placeholder={
                    form.type === 'VIDEO' ? 'YouTube video_id (11 karakter)' : 'Nama/ID Channel'
                  }
                  value={form.reference_id}
                  onChange={(e) => setForm({ ...form, reference_id: e.target.value })}
                  required={form.type === 'VIDEO'}
                  className="pm-touch w-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-[var(--radius-md)] px-3 py-2 text-sm text-[var(--text-primary)]"
                />
              )}
              <input
                type="text"
                required
                placeholder="Nama / Kata Kunci"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="pm-touch w-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-[var(--radius-md)] px-3 py-2 text-sm text-[var(--text-primary)]"
              />
              <input
                type="text"
                placeholder="Alasan pemblokiran"
                value={form.reason}
                onChange={(e) => setForm({ ...form, reason: e.target.value })}
                className="pm-touch w-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-[var(--radius-md)] px-3 py-2 text-sm text-[var(--text-primary)]"
              />
              <Button type="submit" variant="danger" className="w-full">
                Simpan Blacklist
              </Button>
            </form>
          </Card>

          <Card padding="p-0" className="lg:col-span-8 overflow-hidden">
            <div className="px-4 py-3.5 border-b border-[var(--border-subtle)] flex items-center justify-between">
              <h2 className="font-semibold text-sm sm:text-base text-[var(--text-primary)]">
                Daftar Blacklist
              </h2>
              <span className="text-xs text-[var(--text-muted)]">{blacklists.length} aturan</span>
            </div>

            {loading ? (
              <EmptyState variant="loading" title="Memuat blacklist..." />
            ) : error ? (
              <EmptyState variant="error" title="Gagal memuat" description={error} onRetry={fetchBlacklists} />
            ) : blacklists.length === 0 ? (
              <EmptyState variant="empty" title="Belum ada aturan blacklist" />
            ) : (
              <div className="divide-y divide-[var(--border-subtle)]">
                {blacklists.map((bl) => (
                  <div key={bl._id} className="p-4 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <span className="text-[11px] px-2 py-0.5 rounded-[var(--radius-sm)] bg-[var(--status-danger-bg)] text-[var(--status-danger)] font-semibold mr-2">
                        {bl.type}
                      </span>
                      <span className="text-sm font-medium text-[var(--text-primary)]">{bl.name}</span>
                      {bl.reference_id && (
                        <span className="text-xs text-[var(--text-muted)] ml-2">({bl.reference_id})</span>
                      )}
                      {bl.reason && (
                        <p className="text-xs text-[var(--text-muted)] mt-1">Alasan: {bl.reason}</p>
                      )}
                    </div>
                    <button
                      onClick={() => handleDelete(bl._id)}
                      aria-label="Hapus blacklist"
                      className="pm-touch flex items-center justify-center rounded-[var(--radius-sm)] hover:bg-[var(--status-danger-bg)] text-[var(--status-danger)]"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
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
