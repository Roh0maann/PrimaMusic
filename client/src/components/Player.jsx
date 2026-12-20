import { PlayCircle } from 'lucide-react'
import { useYouTubePlayer } from '../hooks/useYouTubePlayer'
import Button from './Button'

export default function Player({
  videoId,
  status,
  elapsedSeconds = 0,
  onEnded,
  onError,
  onPlay,
  onPause,
  onSeek,
  compact = false,
}) {
  const { containerRef, started, startPlayer } = useYouTubePlayer({
    videoId,
    status,
    elapsedSeconds,
    onEnded,
    onError,
    onPlay,
    onPause,
    onSeek,
  })

  return (
    <div className="relative w-full aspect-video rounded-[var(--radius-lg)] overflow-hidden bg-black/85 border border-[var(--border-subtle)]">
      {/* Keep iframe visible (never display: none per PRD Section 16) */}
      <div ref={containerRef} className="w-full h-full" />

      {!started && (
        <div
          className={`absolute inset-0 bg-[var(--bg-canvas)]/92 backdrop-blur-sm flex flex-col items-center justify-center text-center ${
            compact ? 'p-3 gap-2' : 'p-6 gap-4'
          }`}
        >
          {!compact && (
            <p className="text-sm text-[var(--text-secondary)] max-w-md">
              Kebijakan autoplay browser memerlukan interaksi klik awal oleh Admin sebelum speaker kampus memutar audio YouTube.
            </p>
          )}
          <Button id="start-campus-player" size={compact ? 'sm' : 'lg'} onClick={startPlayer}>
            <PlayCircle className={compact ? 'w-4 h-4' : 'w-5 h-5'} />
            {compact ? 'Aktifkan Audio' : 'Start Player'}
          </Button>
        </div>
      )}
    </div>
  )
}
