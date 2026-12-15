import { useState, useEffect, useCallback } from 'react'
import { FileText } from 'lucide-react'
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
      <Card padding="p-0" className="overflow-hidden">
        <div className="px-4 py-3 border-b border-[var(--border-subtle)] flex flex-wrap gap-2">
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
              <FileText className="w-3.5 h-3.5" />
              {label}
            </Button>
          ))}
        </div>

        {loading ? (
          <EmptyState variant="loading" title="Memuat riwayat..." />
        ) : error ? (
          <EmptyState variant="error" title="Gagal memuat" description={error} onRetry={fetchHistory} />
        ) : (
          <div className="divide-y divide-[var(--border-subtle)] max-h-[560px] overflow-y-auto">
            {subtab === 'playback' &&
              (playbackHistory.length === 0 ? (
                <EmptyState variant="empty" title="Belum ada histori playback" />
              ) : (
                playbackHistory.map((h) => (
                  <div key={h._id} className="px-4 py-3 flex items-center justify-between gap-3 text-xs">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-[var(--text-primary)] truncate">
                        {h.track_id?.title}
                      </p>
                      <p className="text-[var(--text-muted)]">
                        {h.requested_by_user?.name ||
                          (h.requested_by_guest ? 'Guest' : 'Campus Playlist')}{' '}
                        · {new Date(h.started_at).toLocaleString()}
                      </p>
                    </div>
                    <span className="px-2.5 py-1 rounded-[var(--radius-full)] bg-[var(--bg-surface)] font-semibold">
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
                  <div key={m._id} className="px-4 py-3 flex items-center justify-between gap-3 text-xs">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-[var(--text-primary)] truncate">
                        {m.request_id?.track_id?.title || 'Track'} — {m.action}
                      </p>
                      <p className="text-[var(--text-muted)]">
                        Moderator: {m.moderator_id?.name} · {m.reason || '-'}
                      </p>
                    </div>
                    <span className="text-[var(--text-muted)] flex-shrink-0">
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
                  <div key={a._id} className="px-4 py-3 flex items-center justify-between gap-3 text-xs">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-[var(--text-primary)]">
                        [{a.actor_type}] {a.action}
                      </p>
                      <p className="text-[var(--text-muted)] truncate">
                        Actor: {a.actor_id?.name || a.actor_type} · Target: {a.target || '-'}
                      </p>
                    </div>
                    <span className="text-[var(--text-muted)] flex-shrink-0">
                      {new Date(a.created_at).toLocaleString()}
                    </span>
                  </div>
                ))
              ))}
          </div>
        )}
      </Card>
    </AdminLayout>
  )
}
