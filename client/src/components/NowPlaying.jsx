import { useEffect, useState } from 'react'
import { Disc3, Clock, Pause, Radio } from 'lucide-react'
import Card from './Card'
import { formatDurationSeconds } from '../lib/format'

export default function NowPlaying({ playerState }) {
  const track = playerState?.track || null
  const status = playerState?.status || 'IDLE'
  const isPlaying = status === 'PLAYING'
  const isPaused = status === 'PAUSED'

  const [elapsed, setElapsed] = useState(playerState?.elapsed_seconds || 0)

  useEffect(() => {
    setElapsed(playerState?.elapsed_seconds || 0)
    if (!isPlaying || !track) return
    const timer = setInterval(() => {
      setElapsed((prev) => (track.duration ? Math.min(track.duration, prev + 1) : prev + 1))
    }, 1000)
    return () => clearInterval(timer)
  }, [playerState?.elapsed_seconds, isPlaying, track])

  return (
    <Card className="relative overflow-hidden bg-gradient-to-br from-violet-900/50 via-purple-900/30 to-fuchsia-900/30">
      {track?.thumbnail && (
        <div
          className="absolute inset-0 opacity-20 blur-2xl scale-110 pointer-events-none"
          style={{
            backgroundImage: `url(${track.thumbnail})`,
            backgroundSize: 'cover',
            backgroundPosition: 'center',
          }}
        />
      )}
      <div className="relative flex items-center gap-4">
        <div className="relative flex-shrink-0">
          {track?.thumbnail ? (
            <img
              src={track.thumbnail}
              alt={track.title}
              className={`w-20 h-20 sm:w-24 sm:h-24 rounded-[var(--radius-md)] object-cover shadow-lg ${
                isPlaying ? 'ring-2 ring-[var(--status-success)]/60' : ''
              }`}
            />
          ) : (
            <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-[var(--radius-md)] bg-[var(--accent-soft)] flex items-center justify-center shadow-lg">
              <Disc3 className="w-10 h-10 text-[var(--text-muted)]" />
            </div>
          )}
          {track && (
            <span
              className={`absolute -top-1.5 -right-1.5 flex items-center gap-1 text-white text-[10px] font-bold px-2 py-0.5 rounded-[var(--radius-full)] shadow-md ${
                isPlaying ? 'bg-[var(--status-success)]' : 'bg-[var(--status-warning)]'
              }`}
            >
              {isPlaying ? (
                <>
                  <span className="w-1.5 h-1.5 bg-white rounded-full animate-pulse" />
                  LIVE
                </>
              ) : (
                <>
                  <Pause className="w-2.5 h-2.5" />
                  PAUSED
                </>
              )}
            </span>
          )}
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1">
            <Radio className="w-3.5 h-3.5 text-[var(--accent-secondary)]" />
            <p className="text-xs text-[var(--accent-secondary)] font-semibold uppercase tracking-wider">
              Now Playing
            </p>
            {playerState?.source === 'PLAYLIST' && track && (
              <span className="text-[10px] px-2 py-0.5 rounded-[var(--radius-full)] bg-[var(--bg-surface)] text-[var(--text-secondary)]">
                Campus Playlist
              </span>
            )}
          </div>

          {track ? (
            <>
              <h1 className="text-base sm:text-xl font-bold text-[var(--text-primary)] pm-line-clamp-2 leading-tight">
                {track.title}
              </h1>
              <p className="text-[var(--text-secondary)] text-xs sm:text-sm truncate mt-0.5">
                {track.channel}
              </p>
              <div className="flex flex-wrap items-center gap-3 mt-2 text-[var(--text-muted)] text-xs">
                <span className="flex items-center gap-1 font-mono">
                  <Clock className="w-3 h-3" />
                  {formatDurationSeconds(elapsed)} / {formatDurationSeconds(track.duration)}
                </span>
                {playerState?.requested_by && <span>Diminta oleh: {playerState.requested_by}</span>}
              </div>
              {track.duration > 0 && (
                <div className="w-full h-1.5 bg-[var(--bg-surface)] rounded-[var(--radius-full)] overflow-hidden mt-2.5">
                  <div
                    className={`h-full transition-all duration-500 ${
                      isPaused
                        ? 'bg-[var(--status-warning)]'
                        : 'bg-gradient-to-r from-[var(--accent-primary)] to-[var(--accent-secondary)]'
                    }`}
                    style={{
                      width: `${Math.min(100, Math.round((elapsed / track.duration) * 100))}%`,
                    }}
                  />
                </div>
              )}
            </>
          ) : (
            <div>
              <h1 className="text-base sm:text-lg font-bold text-[var(--text-secondary)]">
                Belum ada lagu diputar
              </h1>
              <p className="text-[var(--text-muted)] text-xs sm:text-sm mt-0.5">
                Cari dan request lagu untuk diputar di speaker kampus
              </p>
            </div>
          )}
        </div>
      </div>
    </Card>
  )
}
