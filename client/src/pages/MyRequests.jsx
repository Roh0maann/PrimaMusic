import { useState, useEffect, useCallback } from 'react'
import { ClipboardList, Music2, XCircle } from 'lucide-react'
import api from '../lib/api'
import { useAuth, useSocket } from '../hooks/useSocket'
import { useQuota } from '../hooks/useQuota'
import Layout from '../components/Layout'
import Card from '../components/Card'
import EmptyState from '../components/EmptyState'
import QuotaBadge from '../components/QuotaBadge'
import Toast from '../components/Toast'

const STATUS_CONFIG = {
  PENDING:      { label: 'Menunggu',      cls: 'bg-[var(--status-warning-bg)] text-[var(--status-warning)] border-[var(--status-warning)]/30' },
  NEEDS_REVIEW: { label: 'Perlu Review',  cls: 'bg-[var(--status-warning-bg)] text-[var(--status-warning)] border-[var(--status-warning)]/30' },
  APPROVED:     { label: 'Disetujui',     cls: 'bg-[var(--status-success-bg)] text-[var(--status-success)] border-[var(--status-success)]/30' },
  QUEUED:       { label: 'Dalam Antrean', cls: 'bg-[var(--status-info-bg)] text-[var(--status-info)] border-[var(--status-info)]/30' },
  PLAYING:      { label: 'Diputar',       cls: 'bg-[var(--accent-soft)] text-[var(--accent-secondary)] border-[var(--accent-primary)]/40' },
  PLAYED:       { label: 'Selesai',       cls: 'bg-[var(--bg-surface)] text-[var(--text-muted)] border-[var(--border-subtle)]' },
  REJECTED:     { label: 'Ditolak',       cls: 'bg-[var(--status-danger-bg)] text-[var(--status-danger)] border-[var(--status-danger)]/30' },
  SKIPPED:      { label: 'Diskip',        cls: 'bg-[var(--bg-surface)] text-[var(--text-muted)] border-[var(--border-subtle)]' },
  CANCELLED:    { label: 'Dibatalkan',    cls: 'bg-[var(--bg-surface)] text-[var(--text-muted)] border-[var(--border-subtle)]' },
}

const CANCELLABLE_STATUSES = ['PENDING', 'NEEDS_REVIEW', 'APPROVED', 'QUEUED']

export default function MyRequests() {
  const { user } = useAuth()
  const { notifications, dismissNotification } = useSocket()
  const { quota, refreshQuota } = useQuota(user)

  const [requests, setRequests] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [cancellingId, setCancellingId] = useState(null)

  const fetchMyRequests = useCallback(async () => {
    setError('')
    try {
      if (!user) {
        await api.post('/guest/session').catch(() => {})
      }
      const { data } = await api.get('/requests/my')
      setRequests(data?.data || [])
    } catch (err) {
      setError(err.response?.data?.message || 'Gagal memuat riwayat request.')
    } finally {
      setLoading(false)
    }
  }, [user])

  useEffect(() => {
    fetchMyRequests()
  }, [fetchMyRequests])

  useEffect(() => {
    if (notifications.length > 0) {
      fetchMyRequests()
    }
  }, [notifications.length, fetchMyRequests])

  const handleCancel = async (id) => {
    setCancellingId(id)
    try {
      await api.delete(`/requests/${id}`)
      await Promise.all([fetchMyRequests(), refreshQuota()])
    } catch (err) {
      setError(err.response?.data?.message || 'Gagal membatalkan request.')
    } finally {
      setCancellingId(null)
    }
  }

  return (
    <Layout>
      <div className="space-y-5">
        <Toast notifications={notifications} onDismiss={dismissNotification} />

        <QuotaBadge quota={quota} isLoggedIn={Boolean(user)} />

        <Card padding="p-0" className="overflow-hidden">
          <div className="px-4 py-3.5 border-b border-[var(--border-subtle)] flex items-center gap-2">
            <ClipboardList className="w-4 h-4 text-[var(--accent-primary)]" />
            <h1 className="font-semibold text-[var(--text-primary)] text-sm sm:text-base">
              Riwayat & Status Request Saya
            </h1>
            <span className="ml-auto text-xs text-[var(--text-muted)]">{requests.length} item</span>
          </div>

          {loading ? (
            <EmptyState variant="loading" title="Memuat daftar request..." />
          ) : error ? (
            <EmptyState variant="error" title="Gagal memuat" description={error} onRetry={fetchMyRequests} />
          ) : requests.length === 0 ? (
            <EmptyState
              variant="empty"
              title="Belum ada request"
              description="Cari lagu di Beranda lalu tekan Request untuk menambahkannya."
            />
          ) : (
            <ul className="divide-y divide-[var(--border-subtle)]">
              {requests.map((req) => {
                const status = STATUS_CONFIG[req.status] || STATUS_CONFIG.PENDING
                const canCancel = CANCELLABLE_STATUSES.includes(req.status)
                return (
                  <li
                    key={req._id}
                    className="flex items-center gap-3 px-4 py-3 hover:bg-[var(--bg-surface-hover)] transition-colors"
                  >
                    {req.track_id?.thumbnail ? (
                      <img
                        src={req.track_id.thumbnail}
                        alt={req.track_id.title}
                        className="w-11 h-11 rounded-[var(--radius-sm)] object-cover flex-shrink-0"
                      />
                    ) : (
                      <div className="w-11 h-11 rounded-[var(--radius-sm)] bg-[var(--accent-soft)] flex items-center justify-center flex-shrink-0">
                        <Music2 className="w-4 h-4 text-[var(--text-muted)]" />
                      </div>
                    )}

                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-[var(--text-primary)] text-sm pm-line-clamp-2 leading-snug">
                        {req.track_id?.title}
                      </p>
                      <p className="text-[var(--text-muted)] text-xs truncate mt-0.5">
                        {req.track_id?.channel}
                      </p>
                      {req.moderation_reason && req.status === 'REJECTED' && (
                        <p className="text-[var(--status-danger)] text-xs mt-0.5">
                          Alasan: {req.moderation_reason}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center gap-2 flex-shrink-0">
                      <span
                        className={`text-xs px-2.5 py-1 rounded-[var(--radius-full)] border font-medium ${status.cls}`}
                      >
                        {status.label}
                      </span>
                      {canCancel && (
                        <button
                          onClick={() => handleCancel(req._id)}
                          disabled={cancellingId === req._id}
                          aria-label="Batalkan request"
                          title="Batalkan request"
                          className="pm-touch flex items-center justify-center rounded-[var(--radius-sm)] text-[var(--text-muted)] hover:text-[var(--status-danger)] hover:bg-[var(--status-danger-bg)] transition-colors disabled:opacity-40"
                        >
                          <XCircle className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </li>
                )
              })}
            </ul>
          )}
        </Card>
      </div>
    </Layout>
  )
}
