import { Music2 } from 'lucide-react'
import Card from './Card'
import EmptyState from './EmptyState'
import { formatDurationSeconds } from '../lib/format'

export default function QueueList({ queue = [], loading = false, error = '', onRetry }) {
  return (
    <Card padding="p-6 sm:p-8" className="space-y-5">
      <div className="flex items-center justify-between gap-2">
        <h2 className="pm-subheading">Antrean Lagu</h2>
        <span className="text-[12px] font-medium px-3 py-1 rounded-[var(--radius-tags)] bg-[var(--color-powder-blue)] text-[var(--text-ink)]">
          {queue.length} lagu
        </span>
      </div>

      {loading ? (
        <EmptyState variant="loading" title="Memuat antrean..." />
      ) : error ? (
        <EmptyState
          variant="error"
          title="Gagal memuat antrean"
          description={error}
          onRetry={onRetry}
        />
      ) : queue.length === 0 ? (
        <EmptyState
          variant="empty"
          title="Antrean masih kosong"
          description="Campus Playlist akan diputar otomatis saat antrean kosong."
        />
      ) : (
        <ul className="divide-y divide-[var(--border-hairline)] max-h-[460px] overflow-y-auto -mx-2 px-2">
          {queue.map((item, idx) => {
            const requesterName =
              item.request_id?.user_id?.name || (item.request_id?.guest_id ? 'Guest' : 'Admin')
            return (
              <li
                key={item._id}
                className="flex items-center gap-3.5 py-3.5 px-2 rounded-[var(--radius-cards-sm)] hover:bg-[var(--bg-hover)] transition-colors"
              >
                <span className="text-[13px] font-medium font-mono text-[var(--text-fog)] w-5 text-center flex-shrink-0">
                  {idx + 1}
                </span>
                {item.track_id?.thumbnail ? (
                  <img
                    src={item.track_id.thumbnail}
                    alt={item.track_id.title}
                    className="w-12 h-12 rounded-[14px] object-cover flex-shrink-0 bg-[var(--bg-subtle)]"
                  />
                ) : (
                  <div className="w-12 h-12 rounded-[14px] bg-[var(--color-lavender-wash)] flex items-center justify-center flex-shrink-0">
                    <Music2 className="w-4 h-4 text-[var(--text-ink)]" strokeWidth={1.5} />
                  </div>
                )}
                <div className="flex-1 min-w-0">
                  <p className="font-medium text-[var(--text-ink)] text-[15px] pm-line-clamp-2 leading-snug">
                    {item.track_id?.title}
                  </p>
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 mt-1">
                    <span className="text-[var(--text-graphite)] text-[13px] truncate">
                      {item.track_id?.channel}
                    </span>
                    <span className="px-2 py-0.5 rounded-[var(--radius-tags)] bg-[var(--color-powder-blue)] text-[var(--text-ink)] text-[11px] font-medium">
                      Diminta oleh {requesterName}
                    </span>
                  </div>
                </div>
                <span className="text-[13px] text-[var(--text-fog)] font-mono flex-shrink-0">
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
