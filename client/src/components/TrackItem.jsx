import { Music2 } from 'lucide-react'
import Button from './Button'
import { formatDurationSeconds } from '../lib/format'

export default function TrackItem({
  track,
  onRequest,
  requesting = false,
  disabled = false,
  actionSlot = null,
}) {
  return (
    <li className="flex items-center gap-3.5 px-4 py-3.5 hover:bg-[var(--bg-hover)] transition-colors">
      {track.thumbnail ? (
        <img
          src={track.thumbnail}
          alt={track.title}
          className="w-14 h-11 rounded-[12px] object-cover flex-shrink-0 bg-[var(--bg-subtle)]"
        />
      ) : (
        <div className="w-14 h-11 rounded-[12px] bg-[var(--color-powder-blue)] flex items-center justify-center flex-shrink-0">
          <Music2 className="w-4 h-4 text-[var(--color-iris-blue)]" strokeWidth={1.5} />
        </div>
      )}

      <div className="flex-1 min-w-0">
        <p className="font-medium text-[var(--text-ink)] text-[15px] pm-line-clamp-2 leading-snug">
          {track.title}
        </p>
        <p className="text-[var(--text-graphite)] text-[13px] truncate mt-0.5">
          {track.channel} ·{' '}
          <span className="font-mono">
            {track.duration ? formatDurationSeconds(track.duration) : '--:--'}
          </span>
        </p>
      </div>

      {actionSlot || (
        <Button
          id={`request-${track.video_id}`}
          variant="primary"
          size="sm"
          onClick={() => onRequest?.(track)}
          disabled={requesting || disabled}
          className="flex-shrink-0"
        >
          {requesting ? 'Mengirim...' : 'Request'}
        </Button>
      )}
    </li>
  )
}
