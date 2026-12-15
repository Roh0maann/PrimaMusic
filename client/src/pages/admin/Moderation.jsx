import { useState, useEffect, useCallback } from 'react'
import { CheckCircle, XCircle } from 'lucide-react'
import api from '../../lib/api'
import { useSocket } from '../../hooks/useSocket'
import AdminLayout from './AdminLayout'
import Card from '../../components/Card'
import Button from '../../components/Button'
import EmptyState from '../../components/EmptyState'
import { formatDurationSeconds } from '../../components/TrackItem'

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
      <div className="space-y-4">
        {feedback && (
          <div className="px-4 py-3 rounded-[var(--radius-md)] bg-[var(--status-success-bg)] border border-[var(--status-success)]/35 text-[var(--status-success)] text-sm">
            {feedback}
          </div>
        )}

        <Card padding="p-0" className="overflow-hidden">
          <div className="px-4 py-3.5 border-b border-[var(--border-subtle)] flex items-center justify-between">
            <h1 className="font-semibold text-[var(--text-primary)] text-sm sm:text-base">
              Moderasi Request Masuk
            </h1>
            <span className="text-xs px-2.5 py-0.5 rounded-[var(--radius-full)] bg-[var(--status-warning-bg)] text-[var(--status-warning)] font-semibold">
              {requests.length}
            </span>
          </div>

          {loading ? (
            <EmptyState variant="loading" title="Memuat request..." />
          ) : error ? (
            <EmptyState variant="error" title="Gagal memuat" description={error} onRetry={fetchRequests} />
          ) : requests.length === 0 ? (
            <EmptyState variant="empty" title="Tidak ada request menunggu moderasi" />
          ) : (
            <div className="divide-y divide-[var(--border-subtle)]">
              {requests.map((req) => (
                <div key={req._id} className="p-4 space-y-3">
                  <div className="flex items-start gap-3">
                    {req.track_id?.thumbnail && (
                      <img
                        src={req.track_id.thumbnail}
                        alt=""
                        className="w-12 h-12 rounded-[var(--radius-sm)] object-cover flex-shrink-0"
                      />
                    )}
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-sm text-[var(--text-primary)] pm-line-clamp-2">
                        {req.track_id?.title}
                      </p>
                      <p className="text-xs text-[var(--text-muted)] truncate mt-0.5">
                        {req.track_id?.channel} · {formatDurationSeconds(req.track_id?.duration)}
                      </p>
                      <div className="flex flex-wrap items-center gap-2 mt-1.5">
                        <span className="text-[11px] px-2 py-0.5 rounded-[var(--radius-full)] bg-[var(--status-warning-bg)] text-[var(--status-warning)]">
                          {req.status}
                        </span>
                        {req.track_id?.age_limit >= 18 && (
                          <span className="text-[11px] px-2 py-0.5 rounded-[var(--radius-full)] bg-[var(--status-danger-bg)] text-[var(--status-danger)]">
                            18+
                          </span>
                        )}
                        <span className="text-xs text-[var(--text-muted)]">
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
                      className="pm-touch flex-1 min-w-[180px] bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-[var(--radius-sm)] px-3 py-2 text-xs text-[var(--text-primary)] placeholder-[var(--text-muted)]"
                    />
                    <Button size="sm" onClick={() => handleApprove(req._id)}>
                      <CheckCircle className="w-4 h-4" /> Approve
                    </Button>
                    <Button variant="danger" size="sm" onClick={() => handleReject(req._id)}>
                      <XCircle className="w-4 h-4" /> Reject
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
