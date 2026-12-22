import { useState, useEffect, useCallback } from 'react'
import api from '../../lib/api'
import { useSocket } from '../../hooks/useSocket'
import AdminLayout from './AdminLayout'
import Card from '../../components/Card'
import Button from '../../components/Button'
import EmptyState from '../../components/EmptyState'
import { formatDurationSeconds } from '../../lib/format'

export default function Moderation() {
  const { adminSignal, refreshPublicState } = useSocket()
  const [requests, setRequests] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [rejectReasons, setRejectReasons] = useState({})
  const [feedback, setFeedback] = useState('')

  const fetchRequests = useCallback(async () => {
    setError('')
    try {
      const { data } = await api.get('/admin/requests')
      setRequests(data?.data || [])
    } catch (err) {
      setError(err.response?.data?.message || 'Gagal memuat daftar moderasi.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchRequests()
  }, [fetchRequests, adminSignal])

  const handleApprove = async (id) => {
    setFeedback('')
    try {
      await api.post(`/admin/requests/${id}/approve`)
      setFeedback('Request disetujui dan masuk antrean.')
      await Promise.all([fetchRequests(), refreshPublicState()])
    } catch (err) {
      setError(err.response?.data?.message || 'Gagal menyetujui request.')
    }
  }

  const handleReject = async (id) => {
    setFeedback('')
    try {
      const reason = rejectReasons[id] || 'Ditolak oleh Admin.'
      await api.post(`/admin/requests/${id}/reject`, { reason })
      setFeedback('Request ditolak.')
      await fetchRequests()
    } catch (err) {
      setError(err.response?.data?.message || 'Gagal menolak request.')
    }
  }

  return (
    <AdminLayout>
      <div className="space-y-6">
        <div className="flex items-baseline justify-between">
          <h1 className="pm-heading">Moderasi Request Masuk</h1>
          <span className="text-[13px] font-medium px-3 py-1 rounded-[var(--radius-tags)] bg-[var(--color-solar-wash)] text-[var(--text-ink)]">
            {requests.length} menunggu
          </span>
        </div>

        {feedback && (
          <div className="px-5 py-3.5 rounded-[var(--radius-cards-sm)] bg-[var(--color-mint-wash)] text-[var(--text-ink)] text-[14px]">
            {feedback}
          </div>
        )}

        <Card padding="p-4 sm:p-6" className="overflow-hidden">
          {loading ? (
            <EmptyState variant="loading" title="Memuat request..." />
          ) : error ? (
            <EmptyState variant="error" title="Gagal memuat" description={error} onRetry={fetchRequests} />
          ) : requests.length === 0 ? (
            <EmptyState variant="empty" title="Tidak ada request menunggu moderasi" />
          ) : (
            <div className="divide-y divide-[var(--border-hairline)]">
              {requests.map((req) => (
                <div key={req._id} className="py-4 px-2 space-y-3">
                  <div className="flex items-start gap-3.5">
                    {req.track_id?.thumbnail && (
                      <img
                        src={req.track_id.thumbnail}
                        alt=""
                        className="w-14 h-11 rounded-[12px] object-cover flex-shrink-0 bg-[var(--bg-subtle)]"
                      />
                    )}
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-[15px] text-[var(--text-ink)] pm-line-clamp-2">
                        {req.track_id?.title}
                      </p>
                      <p className="text-[13px] text-[var(--text-graphite)] truncate mt-0.5">
                        {req.track_id?.channel} · {formatDurationSeconds(req.track_id?.duration)}
                      </p>
                      <div className="flex flex-wrap items-center gap-2 mt-2">
                        <span className="text-[12px] font-medium px-2.5 py-0.5 rounded-[var(--radius-tags)] bg-[var(--color-solar-wash)] text-[var(--text-ink)]">
                          {req.status}
                        </span>
                        {req.track_id?.age_limit >= 18 && (
                          <span className="text-[12px] font-medium px-2.5 py-0.5 rounded-[var(--radius-tags)] bg-[var(--status-danger-bg)] text-[var(--status-danger)]">
                            18+
                          </span>
                        )}
                        <span className="text-[13px] text-[var(--text-graphite)]">
                          Peminta:{' '}
                          {req.user_id
                            ? `${req.user_id.name} (${req.user_id.student_id})`
                            : 'Guest'}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="text"
                      placeholder="Alasan (opsional untuk reject)..."
                      value={rejectReasons[req._id] || ''}
                      onChange={(e) =>
                        setRejectReasons((r) => ({ ...r, [req._id]: e.target.value }))
                      }
                      className="flex-1 min-w-[180px] bg-[var(--bg-canvas)] border border-[var(--border-hairline)] focus:border-[var(--color-iris-blue)] rounded-[var(--radius-inputs)] px-4 py-2 text-[14px] text-[var(--text-ink)] placeholder-[var(--text-fog)] focus:outline-none transition-colors"
                    />
                    <Button size="sm" onClick={() => handleApprove(req._id)}>
                      Approve
                    </Button>
                    <Button variant="danger" size="sm" onClick={() => handleReject(req._id)}>
                      Reject
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </AdminLayout>
  )
}
