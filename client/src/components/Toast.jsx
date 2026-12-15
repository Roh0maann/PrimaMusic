import { Bell, X } from 'lucide-react'

const NOTIF_LABELS = {
  PENDING: 'Menunggu moderasi Admin',
  NEEDS_REVIEW: 'Sedang ditinjau Admin',
  APPROVED: 'Disetujui & masuk antrean',
  PLAYING: 'Sedang diputar sekarang!',
  PLAYED: 'Selesai diputar',
  REJECTED: 'Ditolak oleh Admin',
  SKIPPED: 'Diskip oleh Admin',
  CANCELLED: 'Dibatalkan',
}

export default function Toast({ notifications = [], onDismiss }) {
  if (!notifications.length) return null

  return (
    <div className="space-y-2">
      {notifications.map((n) => (
        <div
          key={n.id}
          className="px-4 py-2.5 rounded-[var(--radius-md)] bg-[var(--accent-soft)] border border-[var(--accent-primary)]/35 text-[var(--text-primary)] text-xs sm:text-sm flex items-center justify-between gap-3"
        >
          <div className="flex items-center gap-2 min-w-0">
            <Bell className="w-4 h-4 text-[var(--accent-secondary)] flex-shrink-0" />
            <span className="truncate">
              <strong>{n.track?.title || 'Request'}</strong>: {NOTIF_LABELS[n.status] || n.status}
              {n.moderation_reason ? ` (${n.moderation_reason})` : ''}
            </span>
          </div>
          {onDismiss && (
            <button
              onClick={() => onDismiss(n.id)}
              aria-label="Tutup notifikasi"
              className="pm-touch flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)] flex-shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      ))}
    </div>
  )
}
