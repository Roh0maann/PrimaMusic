import { X } from 'lucide-react'

const NOTIF_LABELS = {
  PENDING: 'Menunggu moderasi Admin',
  NEEDS_REVIEW: 'Sedang ditinjau Admin',
  APPROVED: 'Disetujui & masuk antrean',
  PLAYING: 'Sedang diputar sekarang',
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
          className="px-5 py-3 rounded-[var(--radius-cards-sm)] bg-[var(--color-powder-blue)] text-[var(--text-ink)] text-[14px] flex items-center justify-between gap-3"
        >
          <span className="truncate">
            <span className="font-medium">{n.track?.title || 'Request'}</span>:{' '}
            <span className="text-[var(--text-graphite)]">
              {NOTIF_LABELS[n.status] || n.status}
              {n.moderation_reason ? ` (${n.moderation_reason})` : ''}
            </span>
          </span>
          {onDismiss && (
            <button
              onClick={() => onDismiss(n.id)}
              aria-label="Tutup notifikasi"
              className="w-8 h-8 rounded-[var(--radius-pill)] flex items-center justify-center text-[var(--text-graphite)] hover:text-[var(--text-ink)] hover:bg-[var(--bg-hover)] flex-shrink-0 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      ))}
    </div>
  )
}
