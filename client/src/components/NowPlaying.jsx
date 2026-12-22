import { useEffect, useState } from 'react'
import { Disc3 } from 'lucide-react'
import Card from './Card'
import { formatDurationSeconds } from '../lib/format'

export default function NowPlaying({ playerState, showWhenIdle = false }) {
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

  if (!track && !showWhenIdle) {
    return null
  }

  return (
    <Card id="live-stage" padding="p-6 sm:p-10" className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span className="text-[14px] font-medium text-[var(--text-graphite)]">
          Sedang Diputar di Kampus
        </span>

        {track && (
          <div className="flex items-center gap-2">
            {playerState?.source === 'PLAYLIST' && (
              <span className="text-[12px] font-medium px-3 py-1 rounded-[var(--radius-tags)] bg-[var(--color-lavender-wash)] text-[var(--text-ink)]">
                Campus Playlist
              </span>
            )}
            <span
              className={`inline-flex items-center gap-1.5 text-[12px] font-medium px-3 py-1 rounded-[var(--radius-tags)] text-[var(--text-ink)] ${
                isPlaying ? 'bg-[var(--color-mint-wash)]' : 'bg-[var(--color-solar-wash)]'
              }`}
            >
              {isPlaying && (
                <span className="w-2 h-2 rounded-full bg-[var(--color-iris-blue)] animate-pulse" />
              )}
              {isPlaying ? 'LIVE' : isPaused ? 'PAUSED' : 'IDLE'}
            </span>
          </div>
        )}
      </div>

      {track ? (
        <div className="grid grid-cols-1 md:grid-cols-12 gap-6 sm:gap-8 items-center">
          <div className="md:col-span-5">
            <div className="pm-iris-frame">
              {track.thumbnail ? (
                <div className="aspect-video md:aspect-square overflow-hidden rounded-[24px] bg-[var(--bg-subtle)]">
                  <img
                    src={track.thumbnail}
                    alt={track.title}
                    className="w-full h-full object-cover"
                  />
                </div>
              ) : (
                <div className="aspect-video md:aspect-square rounded-[24px] bg-[var(--color-powder-blue)] flex items-center justify-center">
                  <Disc3 className="w-14 h-14 text-[var(--color-iris-blue)]" strokeWidth={1.5} />
                </div>
              )}
            </div>
          </div>

          <div className="md:col-span-7 space-y-4 min-w-0">
            <h2 className="pm-heading pm-line-clamp-2">{track.title}</h2>

            <div className="space-y-1 text-[16px] text-[var(--text-graphite)]">
              <p className="truncate">{track.channel}</p>
              {playerState?.requested_by && (
                <p className="text-[14px] text-[var(--text-fog)]">
                  Diminta oleh{' '}
                  <span className="text-[var(--color-sky-blue)] font-medium">
                    {playerState.requested_by}
                  </span>
                </p>
              )}
            </div>

            <div className="space-y-2 pt-2">
              <div className="flex items-center justify-between text-[13px] font-mono text-[var(--text-fog)]">
                <span>{formatDurationSeconds(elapsed)}</span>
                <span>{formatDurationSeconds(track.duration)}</span>
              </div>

              {track.duration > 0 && (
                <div className="w-full h-2 rounded-[var(--radius-pill)] bg-[var(--color-powder-blue)] overflow-hidden">
                  <div
                    className="h-full rounded-[var(--radius-pill)] bg-[var(--color-sky-blue)] transition-all duration-500"
                    style={{
                      width: `${Math.min(100, Math.round((elapsed / track.duration) * 100))}%`,
                    }}
                  />
                </div>
              )}
            </div>
          </div>
        </div>
      ) : (
        <div className="py-4 space-y-2">
          <h2 className="pm-subheading">Belum ada lagu diputar</h2>
          <p className="text-[16px] text-[var(--text-graphite)]">
            Cari dan ajukan lagu favoritmu untuk diputar di speaker kampus.
          </p>
        </div>
      )}
    </Card>
  )
}
