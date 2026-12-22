import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { ChevronDown, ChevronUp, Radio, X, User, ListMusic } from 'lucide-react'
import { useAuth, useSocket } from '../hooks/useSocket'
import { formatDurationSeconds } from '../lib/format'

export default function LivePlayerBar() {
  const { user } = useAuth()
  const { playerState, queue } = useSocket()
  const location = useLocation()
  const [collapsed, setCollapsed] = useState(false)
  const [detailOpen, setDetailOpen] = useState(false)

  const track = playerState?.track || null
  const status = playerState?.status || 'IDLE'
  const isPlaying = status === 'PLAYING'
  const isPaused = status === 'PAUSED'
  const isLive = Boolean(track && (isPlaying || isPaused))

  const [elapsed, setElapsed] = useState(playerState?.elapsed_seconds || 0)

  useEffect(() => {
    setElapsed(playerState?.elapsed_seconds || 0)
    if (!isPlaying || !track) return
    const timer = setInterval(() => {
      setElapsed((prev) => (track.duration ? Math.min(track.duration, prev + 1) : prev + 1))
    }, 1000)
    return () => clearInterval(timer)
  }, [playerState?.elapsed_seconds, isPlaying, track])

  // Hide on admin/player routes where AdminMiniPlayer or full Player is already active, or when IDLE
  if (!isLive || location.pathname.startsWith('/admin') || location.pathname === '/player') {
    return null
  }

  const upcomingQueue = queue.slice(0, 6)

  if (collapsed) {
    return (
      <div className="fixed bottom-5 right-5 z-40">
        <button
          type="button"
          onClick={() => setCollapsed(false)}
          className="inline-flex items-center gap-2.5 px-4 py-2.5 rounded-[var(--radius-pill)] bg-[var(--bg-card)] border border-[var(--border-hairline)] shadow-[var(--shadow-lg)] text-[14px] font-medium text-[var(--text-ink)] cursor-pointer hover:scale-[1.02] transition-transform"
        >
          <span
            className={`w-2 h-2 rounded-full ${
              isPlaying ? 'bg-[var(--color-iris-blue)] animate-pulse' : 'bg-[var(--text-fog)]'
            }`}
          />
          <span className="max-w-[180px] truncate">{track.title}</span>
          <ChevronUp className="w-4 h-4 text-[var(--text-graphite)]" />
        </button>
      </div>
    )
  }

  return (
    <>
      <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-40 w-[calc(100%-2rem)] max-w-2xl">
        <div className="pm-iris-frame shadow-[var(--shadow-lg)]">
          <div className="bg-[var(--bg-card)] rounded-[24px] px-4 py-3 flex items-center gap-3.5">
            {track.thumbnail ? (
              <img
                src={track.thumbnail}
                alt={track.title}
                className="w-12 h-12 rounded-[14px] object-cover flex-shrink-0"
              />
            ) : (
              <div className="w-12 h-12 rounded-[14px] bg-[var(--color-powder-blue)] flex items-center justify-center flex-shrink-0">
                <Radio className="w-5 h-5 text-[var(--color-iris-blue)]" />
              </div>
            )}

            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 mb-0.5">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold px-2 py-0.5 rounded-[var(--radius-tags)] bg-[var(--color-mint-wash)] text-[var(--text-ink)]">
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      isPlaying ? 'bg-[var(--color-iris-blue)] animate-pulse' : 'bg-[var(--text-fog)]'
                    }`}
                  />
                  {isPlaying ? 'LIVE' : 'PAUSED'}
                </span>
                <span className="text-[12px] text-[var(--text-fog)] truncate font-mono">
                  {formatDurationSeconds(elapsed)} / {formatDurationSeconds(track.duration)}
                </span>
              </div>

              <p className="text-[14px] font-medium text-[var(--text-ink)] truncate">
                {track.title}
              </p>
              <p className="text-[12px] text-[var(--text-graphite)] truncate">
                {track.channel}
                {playerState?.requested_by ? ` · Diminta oleh ${playerState.requested_by}` : ''}
              </p>

              {track.duration > 0 && (
                <div className="w-full h-[3px] rounded-full bg-[var(--bg-subtle)] overflow-hidden mt-1.5">
                  <div
                    className="h-full rounded-full bg-[var(--color-sky-blue)] transition-all duration-500"
                    style={{
                      width: `${Math.min(100, Math.round((elapsed / track.duration) * 100))}%`,
                    }}
                  />
                </div>
              )}
            </div>

            <div className="flex items-center gap-1.5 flex-shrink-0">
              <button
                type="button"
                onClick={() => setDetailOpen(true)}
                className="inline-flex px-3 py-1.5 rounded-[var(--radius-pill)] bg-[var(--color-powder-blue)] text-[var(--text-ink)] text-[12px] font-medium hover:opacity-85 transition-opacity cursor-pointer"
              >
                Detail
              </button>
              <button
                type="button"
                onClick={() => setCollapsed(true)}
                aria-label="Perkecil live player"
                className="w-8 h-8 rounded-[var(--radius-pill)] flex items-center justify-center text-[var(--text-graphite)] hover:bg-[var(--bg-hover)] cursor-pointer"
              >
                <ChevronDown className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Live Player Detail Modal */}
      {detailOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/55 backdrop-blur-sm p-4"
          onClick={() => setDetailOpen(false)}
        >
          <div
            className="pm-card w-full max-w-lg border border-[var(--border-hairline)] shadow-[var(--shadow-lg)] overflow-hidden max-h-[85vh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 border-b border-[var(--border-hairline)] flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold px-2.5 py-0.5 rounded-[var(--radius-tags)] bg-[var(--color-mint-wash)] text-[var(--text-ink)]">
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      isPlaying ? 'bg-[var(--color-iris-blue)] animate-pulse' : 'bg-[var(--text-fog)]'
                    }`}
                  />
                  {isPlaying ? 'LIVE DI KAMPUS' : 'PAUSED'}
                </span>
                {playerState?.source === 'PLAYLIST' && (
                  <span className="text-[11px] font-medium px-2.5 py-0.5 rounded-[var(--radius-tags)] bg-[var(--color-lavender-wash)] text-[var(--text-ink)]">
                    Campus Playlist
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={() => setDetailOpen(false)}
                aria-label="Tutup detail"
                className="w-8 h-8 rounded-full flex items-center justify-center text-[var(--text-graphite)] hover:bg-[var(--bg-hover)] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-6 overflow-y-auto">
              {/* Current Track */}
              <div className="flex gap-4 items-center">
                {track.thumbnail ? (
                  <img
                    src={track.thumbnail}
                    alt={track.title}
                    className="w-20 h-20 rounded-[18px] object-cover flex-shrink-0"
                  />
                ) : (
                  <div className="w-20 h-20 rounded-[18px] bg-[var(--color-powder-blue)] flex items-center justify-center flex-shrink-0">
                    <Radio className="w-7 h-7 text-[var(--color-iris-blue)]" />
                  </div>
                )}
                <div className="min-w-0 space-y-1.5">
                  <h3 className="text-[17px] font-semibold text-[var(--text-ink)] leading-snug pm-line-clamp-2">
                    {track.title}
                  </h3>
                  <p className="text-[14px] text-[var(--text-graphite)] truncate">
                    {track.channel}
                  </p>
                  {playerState?.requested_by && (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-[var(--radius-tags)] bg-[var(--color-powder-blue)] text-[var(--text-ink)] text-[12px] font-medium">
                      <User className="w-3 h-3 text-[var(--color-iris-blue)]" />
                      Diminta oleh {playerState.requested_by}
                    </span>
                  )}
                </div>
              </div>

              {track.duration > 0 && (
                <div className="space-y-1.5">
                  <div className="w-full h-1.5 rounded-full bg-[var(--bg-subtle)] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[var(--color-sky-blue)] transition-all duration-500"
                      style={{
                        width: `${Math.min(100, Math.round((elapsed / track.duration) * 100))}%`,
                      }}
                    />
                  </div>
                  <div className="flex justify-between text-[12px] font-mono text-[var(--text-fog)]">
                    <span>{formatDurationSeconds(elapsed)}</span>
                    <span>{formatDurationSeconds(track.duration)}</span>
                  </div>
                </div>
              )}

              {/* Upcoming Queue */}
              <div className="space-y-3 pt-2 border-t border-[var(--border-hairline)]">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-[var(--text-ink)]">
                    <ListMusic className="w-4 h-4 text-[var(--color-iris-blue)]" />
                    Antrean Berikutnya ({queue.length})
                  </span>
                  {location.pathname !== '/request' && user?.role !== 'ADMIN' && (
                    <Link
                      to="/request"
                      onClick={() => setDetailOpen(false)}
                      className="text-[13px] font-medium text-[var(--color-iris-blue)] hover:underline"
                    >
                      Ajukan Lagu →
                    </Link>
                  )}
                </div>

                {upcomingQueue.length === 0 ? (
                  <p className="text-[13px] text-[var(--text-fog)] py-3 text-center bg-[var(--bg-subtle)] rounded-[var(--radius-cards-sm)]">
                    Antrean kosong. Campus Playlist akan diputar otomatis.
                  </p>
                ) : (
                  <ul className="divide-y divide-[var(--border-hairline)]">
                    {upcomingQueue.map((item, idx) => {
                      const requesterName =
                        item.request_id?.user_id?.name ||
                        (item.request_id?.guest_id ? 'Guest' : 'Admin')
                      return (
                        <li key={item._id} className="py-2.5 flex items-center gap-3">
                          <span className="w-5 text-center text-[12px] font-mono text-[var(--text-fog)] flex-shrink-0">
                            {idx + 1}
                          </span>
                          <div className="flex-1 min-w-0">
                            <p className="text-[13px] font-medium text-[var(--text-ink)] truncate">
                              {item.track_id?.title}
                            </p>
                            <p className="text-[12px] text-[var(--text-graphite)] truncate">
                              {item.track_id?.channel} ·{' '}
                              <span className="text-[var(--color-sky-blue)] font-medium">
                                Diminta oleh {requesterName}
                              </span>
                            </p>
                          </div>
                          <span className="text-[12px] font-mono text-[var(--text-fog)] flex-shrink-0">
                            {formatDurationSeconds(item.track_id?.duration)}
                          </span>
                        </li>
                      )
                    })}
                  </ul>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
