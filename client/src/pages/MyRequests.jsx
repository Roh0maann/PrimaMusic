import { useState, useEffect, useCallback, useRef } from 'react'
import { Music2, X } from 'lucide-react'
import api from '../lib/api'
import { useAuth, useSocket } from '../hooks/useSocket'
import { useQuota } from '../hooks/useQuota'
import Layout from '../components/Layout'
import Card from '../components/Card'
import EmptyState from '../components/EmptyState'
import QuotaBadge from '../components/QuotaBadge'
import Toast from '../components/Toast'

const STATUS_CONFIG = {
  PENDING:      { label: 'Menunggu',      cls: 'bg-[var(--color-solar-wash)] text-[var(--text-ink)]' },
  NEEDS_REVIEW: { label: 'Perlu Review',  cls: 'bg-[var(--color-peach-wash)] text-[var(--text-ink)]' },
  APPROVED:     { label: 'Disetujui',     cls: 'bg-[var(--color-mint-wash)] text-[var(--text-ink)]' },
  QUEUED:       { label: 'Dalam Antrean', cls: 'bg-[var(--color-powder-blue)] text-[var(--text-ink)]' },
  PLAYING:      { label: 'Diputar',       cls: 'bg-[var(--cta-bg)] text-[var(--cta-text)]' },
  PLAYED:       { label: 'Selesai',       cls: 'bg-[var(--bg-subtle)] text-[var(--text-fog)]' },
  REJECTED:     { label: 'Ditolak',       cls: 'bg-[var(--status-danger-bg)] text-[var(--status-danger)]' },
  SKIPPED:      { label: 'Diskip',        cls: 'bg-[var(--bg-subtle)] text-[var(--text-fog)]' },
  CANCELLED:    { label: 'Dibatalkan',    cls: 'bg-[var(--bg-subtle)] text-[var(--text-fog)]' },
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
  const cancelLockRef = useRef(false)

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
    if (cancelLockRef.current) return
    cancelLockRef.current = true
    setCancellingId(id)
    try {
      await api.delete(`/requests/${id}`)
      await Promise.all([fetchMyRequests(), refreshQuota()])
    } catch (err) {
      setError(err.response?.data?.message || 'Gagal membatalkan request.')
    } finally {
      cancelLockRef.current = false
      setCancellingId(null)
    }
  }

  return (
    <Layout>
      <div className="space-y-8">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h1 className="pm-heading-lg">Riwayat & Status Request</h1>
          <span className="text-[13px] font-medium px-3 py-1 rounded-[var(--radius-tags)] bg-[var(--color-powder-blue)] text-[var(--text-ink)]">
            {requests.length} item
          </span>
        </div>

        <Toast notifications={notifications} onDismiss={dismissNotification} />

        <QuotaBadge quota={quota} isLoggedIn={Boolean(user)} />

        <Card padding="p-4 sm:p-6" className="overflow-hidden">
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
            <ul className="divide-y divide-[var(--border-hairline)]">
              {requests.map((req) => {
                const status = STATUS_CONFIG[req.status] || STATUS_CONFIG.PENDING
                const canCancel = CANCELLABLE_STATUSES.includes(req.status)
                return (
                  <li
                    key={req._id}
                    className="flex items-center gap-3.5 px-3 py-3.5 rounded-[var(--radius-cards-sm)] hover:bg-[var(--bg-hover)] transition-colors"
                  >
                    {req.track_id?.thumbnail ? (
                      <img
                        src={req.track_id.thumbnail}
                        alt={req.track_id.title}
                        className="w-12 h-12 rounded-[14px] object-cover flex-shrink-0 bg-[var(--bg-subtle)]"
                      />
                    ) : (
                      <div className="w-12 h-12 rounded-[14px] bg-[var(--color-lavender-wash)] flex items-center justify-center flex-shrink-0">
                        <Music2 className="w-4 h-4 text-[var(--text-ink)]" strokeWidth={1.5} />
                      </div>
                    )}

                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-[var(--text-ink)] text-[15px] pm-line-clamp-2 leading-snug">
                        {req.track_id?.title}
                      </p>
                      <p className="text-[var(--text-graphite)] text-[13px] truncate mt-0.5">
                        {req.track_id?.channel}
                      </p>
                      {req.moderation_reason && req.status === 'REJECTED' && (
                        <p className="text-[var(--status-danger)] text-[13px] mt-0.5">
                          Alasan: {req.moderation_reason}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center gap-2 flex-shrink-0">
                      <span
                        className={`text-[12px] px-3 py-1 rounded-[var(--radius-tags)] font-medium ${status.cls}`}
                      >
                        {status.label}
                      </span>
                      {canCancel && (
                        <button
                          onClick={() => handleCancel(req._id)}
                          disabled={cancellingId === req._id}
                          aria-label="Batalkan request"
                          title="Batalkan request"
                          className="w-8 h-8 flex items-center justify-center rounded-[var(--radius-pill)] text-[var(--text-graphite)] hover:text-[var(--status-danger)] hover:bg-[var(--status-danger-bg)] transition-colors disabled:opacity-40 cursor-pointer"
                        >
                          <X className="w-4 h-4" />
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
