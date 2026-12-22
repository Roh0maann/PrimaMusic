import { useState, useEffect, useCallback } from 'react'
import api from '../../lib/api'
import AdminLayout from './AdminLayout'
import Card from '../../components/Card'
import Button from '../../components/Button'
import EmptyState from '../../components/EmptyState'

export default function History() {
  const [subtab, setSubtab] = useState('playback')
  const [playbackHistory, setPlaybackHistory] = useState([])
  const [moderationHistory, setModerationHistory] = useState([])
  const [auditLogs, setAuditLogs] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const fetchHistory = useCallback(async () => {
    setError('')
    try {
      const [pb, mod, aud] = await Promise.all([
        api.get('/admin/history/playback'),
        api.get('/admin/history/moderation'),
        api.get('/admin/audit-logs'),
      ])
      setPlaybackHistory(pb.data?.data || [])
      setModerationHistory(mod.data?.data || [])
      setAuditLogs(aud.data?.data || [])
    } catch (err) {
      setError(err.response?.data?.message || 'Gagal memuat riwayat & audit log.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchHistory()
  }, [fetchHistory])

  return (
    <AdminLayout>
      <div className="space-y-6">
        <div className="flex flex-wrap gap-2">
          {[
            ['playback', 'Playback History'],
            ['moderation', 'Moderation History'],
            ['audit', 'Audit Logs'],
          ].map(([id, label]) => (
            <Button
              key={id}
              size="sm"
              variant={subtab === id ? 'primary' : 'secondary'}
              onClick={() => setSubtab(id)}
            >
              {label}
            </Button>
          ))}
        </div>

        <Card padding="p-4 sm:p-6" className="overflow-hidden">
          {loading ? (
            <EmptyState variant="loading" title="Memuat riwayat..." />
          ) : error ? (
            <EmptyState variant="error" title="Gagal memuat" description={error} onRetry={fetchHistory} />
          ) : (
            <div className="divide-y divide-[var(--border-hairline)] max-h-[560px] overflow-y-auto">
              {subtab === 'playback' &&
                (playbackHistory.length === 0 ? (
                  <EmptyState variant="empty" title="Belum ada histori playback" />
                ) : (
                  playbackHistory.map((h) => (
                    <div key={h._id} className="py-3.5 px-2 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-[15px] font-medium text-[var(--text-ink)] truncate">
                          {h.track_id?.title}
                        </p>
                        <p className="text-[13px] text-[var(--text-graphite)]">
                          {h.requested_by_user?.name ||
                            (h.requested_by_guest ? 'Guest' : 'Campus Playlist')}{' '}
                          · {new Date(h.started_at).toLocaleString()}
                        </p>
                      </div>
                      <span className="px-3 py-0.5 rounded-[var(--radius-tags)] bg-[var(--color-powder-blue)] text-[12px] font-medium text-[var(--text-ink)] flex-shrink-0">
                        {h.status}
                      </span>
                    </div>
                  ))
                ))}

              {subtab === 'moderation' &&
                (moderationHistory.length === 0 ? (
                  <EmptyState variant="empty" title="Belum ada histori moderasi" />
                ) : (
                  moderationHistory.map((m) => (
                    <div key={m._id} className="py-3.5 px-2 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-[15px] font-medium text-[var(--text-ink)] truncate">
                          {m.request_id?.track_id?.title || 'Track'} — {m.action}
                        </p>
                        <p className="text-[13px] text-[var(--text-graphite)]">
                          Moderator: {m.moderator_id?.name} · {m.reason || '-'}
                        </p>
                      </div>
                      <span className="text-[12px] text-[var(--text-fog)] flex-shrink-0">
                        {new Date(m.created_at).toLocaleString()}
                      </span>
                    </div>
                  ))
                ))}

              {subtab === 'audit' &&
                (auditLogs.length === 0 ? (
                  <EmptyState variant="empty" title="Belum ada audit log" />
                ) : (
                  auditLogs.map((a) => (
                    <div key={a._id} className="py-3.5 px-2 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-[15px] font-medium text-[var(--text-ink)]">
                          [{a.actor_type}] {a.action}
                        </p>
                        <p className="text-[13px] text-[var(--text-graphite)] truncate">
                          Actor: {a.actor_id?.name || a.actor_type} · Target: {a.target || '-'}
                        </p>
                      </div>
                      <span className="text-[12px] text-[var(--text-fog)] flex-shrink-0">
                        {new Date(a.created_at).toLocaleString()}
                      </span>
                    </div>
                  ))
                ))}
            </div>
          )}
        </Card>
      </div>
    </AdminLayout>
  )
}
