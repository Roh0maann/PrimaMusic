import { Music2, Clock, Loader2, Plus } from 'lucide-react'
import Button from './Button'

export function formatDurationSeconds(sec) {
  const totalSec = Math.max(0, Math.floor(sec || 0))
  const m = Math.floor(totalSec / 60)
  const s = totalSec % 60
  return `${m}:${s.toString().padStart(2, '0')}`
}

export default function TrackItem({
  track,
  onRequest,
  requesting = false,
  disabled = false,
  actionSlot = null,
}) {
  return (
    <li className="flex items-center gap-3 px-4 py-3 hover:bg-[var(--bg-surface-hover)] transition-colors">
      {track.thumbnail ? (
        <img
          src={track.thumbnail}
          alt={track.title}
          className="w-12 h-12 rounded-[var(--radius-sm)] object-cover flex-shrink-0"
        />
      ) : (
        <div className="w-12 h-12 rounded-[var(--radius-sm)] bg-[var(--accent-soft)] flex items-center justify-center flex-shrink-0">
          <Music2 className="w-5 h-5 text-[var(--text-muted)]" />
        </div>
      )}

      <div className="flex-1 min-w-0">
        <p className="font-medium text-[var(--text-primary)] text-sm pm-line-clamp-2 leading-snug">
          {track.title}
        </p>
        <p className="text-[var(--text-muted)] text-xs truncate mt-0.5">{track.channel}</p>
        <div className="flex items-center gap-1 text-[var(--text-muted)] text-xs mt-0.5 font-mono">
          <Clock className="w-3 h-3" />
          {track.duration ? formatDurationSeconds(track.duration) : '--:--'}
        </div>
      </div>

      {actionSlot || (
        <Button
          id={`request-${track.video_id}`}
          variant="secondary"
          size="sm"
          onClick={() => onRequest?.(track)}
          disabled={requesting || disabled}
          className="flex-shrink-0"
        >
          {requesting ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <Plus className="w-3.5 h-3.5" />
          )}
          {requesting ? 'Mengirim...' : 'Request'}
        </Button>
      )}
    </li>
  )
}
