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

  const inputCls =
    'w-full bg-[var(--bg-canvas)] border border-[var(--border-hairline)] focus:border-[var(--color-iris-blue)] rounded-[var(--radius-inputs)] px-4 py-2.5 text-[14px] text-[var(--text-ink)] placeholder-[var(--text-fog)] focus:outline-none transition-colors'

  return (
    <AdminLayout>
      <div className="space-y-6">
        {feedback && (
          <div className="px-5 py-3.5 rounded-[var(--radius-cards-sm)] bg-[var(--color-mint-wash)] text-[var(--text-ink)] text-[14px]">
            {feedback}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-4 space-y-4">
            <h1 className="pm-heading">Tambah Blacklist</h1>
            <Card>
              <form onSubmit={handleSubmit} className="space-y-3">
                <select
                  value={form.type}
                  onChange={(e) => setForm({ ...form, type: e.target.value })}
                  className={inputCls}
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
                    className={inputCls}
                  />
                )}
                <input
                  type="text"
                  required
                  placeholder="Nama / Kata Kunci"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className={inputCls}
                />
                <input
                  type="text"
                  placeholder="Alasan pemblokiran"
                  value={form.reason}
                  onChange={(e) => setForm({ ...form, reason: e.target.value })}
                  className={inputCls}
                />
                <Button type="submit" variant="primary" className="w-full">
                  Simpan Blacklist
                </Button>
              </form>
            </Card>
          </div>

          <div className="lg:col-span-8 space-y-4">
            <div className="flex items-baseline justify-between">
              <h2 className="pm-heading">Daftar Blacklist</h2>
              <span className="text-[13px] font-medium px-3 py-1 rounded-[var(--radius-tags)] bg-[var(--color-peach-wash)] text-[var(--text-ink)]">
                {blacklists.length} aturan
              </span>
            </div>

            <Card padding="p-4 sm:p-6" className="overflow-hidden">
              {loading ? (
                <EmptyState variant="loading" title="Memuat blacklist..." />
              ) : error ? (
                <EmptyState variant="error" title="Gagal memuat" description={error} onRetry={fetchBlacklists} />
              ) : blacklists.length === 0 ? (
                <EmptyState variant="empty" title="Belum ada aturan blacklist" />
              ) : (
                <div className="divide-y divide-[var(--border-hairline)]">
                  {blacklists.map((bl) => (
                    <div key={bl._id} className="py-3.5 px-2 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <span className="text-[12px] px-2.5 py-0.5 rounded-[var(--radius-tags)] bg-[var(--status-danger-bg)] text-[var(--status-danger)] font-medium mr-2">
                          {bl.type}
                        </span>
                        <span className="text-[15px] font-medium text-[var(--text-ink)]">
                          {bl.name}
                        </span>
                        {bl.reference_id && (
                          <span className="text-[13px] text-[var(--text-graphite)] ml-2">
                            ({bl.reference_id})
                          </span>
                        )}
                        {bl.reason && (
                          <p className="text-[13px] text-[var(--text-graphite)] mt-1">
                            Alasan: {bl.reason}
                          </p>
                        )}
                      </div>
                      <button
                        onClick={() => handleDelete(bl._id)}
                        aria-label="Hapus blacklist"
                        className="w-8 h-8 flex items-center justify-center rounded-[var(--radius-pill)] hover:bg-[var(--status-danger-bg)] text-[var(--status-danger)] cursor-pointer"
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
      </div>
    </AdminLayout>
  )
}
