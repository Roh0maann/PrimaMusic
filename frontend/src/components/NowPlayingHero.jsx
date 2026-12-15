import { useEffect, useState } from 'react'
import { Disc3, Clock, Pause, Radio } from 'lucide-react'

function formatDurationSeconds(sec) {
  const totalSec = Math.max(0, Math.floor(sec || 0))
  const m = Math.floor(totalSec / 60)
  const s = totalSec % 60
  return `${m}:${s.toString().padStart(2, '0')}`
}

export default function NowPlayingHero({ playerState }) {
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
  }, [playerState?.elapsed_seconds, isPlaying, track?.video_id, track?.duration])

  return (
    <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-violet-900/60 via-purple-900/40 to-fuchsia-900/40 border border-white/10 p-5">
      {track?.thumbnail && (
        <div
          className="absolute inset-0 opacity-20 blur-2xl scale-110"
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
              className={`w-20 h-20 sm:w-24 sm:h-24 rounded-xl object-cover shadow-lg shadow-black/40 ${
                isPlaying ? 'ring-2 ring-emerald-400/50' : ''
              }`}
            />
          ) : (
            <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-xl bg-gradient-to-br from-violet-800 to-fuchsia-900 flex items-center justify-center shadow-lg">
              <Disc3 className="w-10 h-10 text-white/30" />
            </div>
          )}
          {track && (
            <span
              className={`absolute -top-1.5 -right-1.5 flex items-center gap-1 text-white text-[10px] font-bold px-1.5 py-0.5 rounded-full shadow-md ${
                isPlaying ? 'bg-emerald-500' : 'bg-amber-500'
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
            <Radio className="w-3.5 h-3.5 text-violet-300" />
            <p className="text-xs text-violet-300 font-medium uppercase tracking-wider">Now Playing</p>
            {playerState?.source === 'PLAYLIST' && track && (
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-white/10 text-gray-300">
                Campus Playlist
              </span>
            )}
          </div>
          {track ? (
            <>
              <h1 className="text-lg sm:text-xl font-bold text-white leading-tight truncate">{track.title}</h1>
              <p className="text-gray-300 text-sm truncate mt-0.5">{track.channel}</p>
              <div className="flex flex-wrap items-center gap-3 mt-2 text-gray-300 text-xs">
                <span className="flex items-center gap-1 font-mono">
                  <Clock className="w-3 h-3" />
                  {formatDurationSeconds(elapsed)} / {formatDurationSeconds(track.duration)}
                </span>
                {playerState?.requested_by && (
                  <span className="text-gray-400">Diminta oleh: {playerState.requested_by}</span>
                )}
              </div>
              {track.duration > 0 && (
                <div className="w-full h-1 bg-white/10 rounded-full overflow-hidden mt-2.5">
                  <div
                    className={`h-full transition-all duration-500 ${
                      isPaused ? 'bg-amber-400' : 'bg-gradient-to-r from-violet-400 to-fuchsia-400'
                    }`}
                    style={{ width: `${Math.min(100, Math.round((elapsed / track.duration) * 100))}%` }}
                  />
                </div>
              )}
            </>
          ) : (
            <div>
              <h1 className="text-lg font-bold text-gray-400">Belum ada lagu diputar</h1>
              <p className="text-gray-500 text-sm mt-0.5">
                Cari dan request lagu untuk diputar di speaker kampus
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
