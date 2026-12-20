import { ListMusic, Music2, Clock } from 'lucide-react'
import Card from './Card'
import EmptyState from './EmptyState'
import { formatDurationSeconds } from '../lib/format'

export default function QueueList({ queue = [], loading = false, error = '', onRetry }) {
  return (
    <Card padding="p-0" className="overflow-hidden">
      <div className="px-4 py-3.5 border-b border-[var(--border-subtle)] flex items-center gap-2">
        <ListMusic className="w-4 h-4 text-[var(--accent-secondary)]" />
        <h2 className="font-semibold text-[var(--text-primary)] text-sm">
          Antrean Lagu (Live Queue)
        </h2>
        <span className="ml-auto text-xs text-[var(--text-muted)]">{queue.length} lagu</span>
      </div>

      {loading ? (
        <EmptyState variant="loading" title="Memuat antrean..." />
      ) : error ? (
        <EmptyState variant="error" title="Gagal memuat antrean" description={error} onRetry={onRetry} />
      ) : queue.length === 0 ? (
        <EmptyState
          variant="empty"
          title="Antrean masih kosong"
          description="Campus Playlist akan diputar otomatis saat antrean kosong."
        />
      ) : (
        <ul className="divide-y divide-[var(--border-subtle)] max-h-96 overflow-y-auto">
          {queue.map((item, idx) => {
            const requesterName =
              item.request_id?.user_id?.name || (item.request_id?.guest_id ? 'Guest' : 'Admin')
            return (
              <li
                key={item._id}
                className="flex items-center gap-3 px-4 py-3 hover:bg-[var(--bg-surface-hover)] transition-colors"
              >
                <span className="text-xs font-bold text-[var(--accent-primary)] w-5 text-center flex-shrink-0">
                  {idx + 1}
                </span>
                {item.track_id?.thumbnail ? (
                  <img
                    src={item.track_id.thumbnail}
                    alt={item.track_id.title}
                    className="w-10 h-10 rounded-[var(--radius-sm)] object-cover flex-shrink-0"
                  />
                ) : (
                  <div className="w-10 h-10 rounded-[var(--radius-sm)] bg-[var(--bg-surface)] flex items-center justify-center flex-shrink-0">
                    <Music2 className="w-4 h-4 text-[var(--text-muted)]" />
                  </div>
                )}
                <div className="flex-1 min-w-0">
                  <p className="font-medium text-[var(--text-primary)] text-sm pm-line-clamp-2 leading-snug">
                    {item.track_id?.title}
                  </p>
                  <p className="text-[var(--text-muted)] text-xs truncate mt-0.5">
                    {item.track_id?.channel} · {requesterName}
                  </p>
                </div>
                <span className="flex items-center gap-1 text-xs text-[var(--text-muted)] font-mono flex-shrink-0">
                  <Clock className="w-3 h-3" />
                  {formatDurationSeconds(item.track_id?.duration)}
                </span>
              </li>
            )
          })}
        </ul>
      )}
    </Card>
  )
}
