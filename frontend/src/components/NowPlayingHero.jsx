import { Disc3, Clock } from 'lucide-react'

function formatDuration(ms) {
  const totalSec = Math.floor((ms || 0) / 1000)
  const m = Math.floor(totalSec / 60)
  const s = totalSec % 60
  return `${m}:${s.toString().padStart(2, '0')}`
}

export default function NowPlayingHero({ track }) {
  return (
    <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-violet-900/60 via-purple-900/40 to-fuchsia-900/40 border border-white/10 p-5">
      {/* Background blur art */}
      {track?.cover && (
        <div
          className="absolute inset-0 opacity-20 blur-2xl scale-110"
          style={{ backgroundImage: `url(${track.cover})`, backgroundSize: 'cover', backgroundPosition: 'center' }}
        />
      )}
      <div className="relative flex items-center gap-4">
        {/* Cover */}
        <div className="relative flex-shrink-0">
          {track?.cover ? (
            <img
              src={track.cover}
              alt={track.title}
              className="w-20 h-20 sm:w-24 sm:h-24 rounded-xl object-cover shadow-lg shadow-black/40"
            />
          ) : (
            <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-xl bg-gradient-to-br from-violet-800 to-fuchsia-900 flex items-center justify-center shadow-lg">
              <Disc3 className="w-10 h-10 text-white/30" />
            </div>
          )}
          {/* Live badge */}
          {track && (
            <span className="absolute -top-1.5 -right-1.5 flex items-center gap-1 bg-emerald-500 text-white text-[10px] font-bold px-1.5 py-0.5 rounded-full shadow-md">
              <span className="w-1.5 h-1.5 bg-white rounded-full animate-pulse" />
              LIVE
            </span>
          )}
        </div>

        {/* Info */}
        <div className="flex-1 min-w-0">
          <p className="text-xs text-violet-300 font-medium uppercase tracking-wider mb-1">Now Playing</p>
          {track ? (
            <>
              <h1 className="text-lg sm:text-xl font-bold text-white leading-tight truncate">{track.title}</h1>
              <p className="text-gray-300 text-sm truncate mt-0.5">{track.artist}</p>
              {track.album && <p className="text-gray-500 text-xs truncate mt-0.5">{track.album}</p>}
              <div className="flex items-center gap-1.5 mt-2 text-gray-400 text-xs">
                <Clock className="w-3 h-3" />
                <span>{formatDuration(track.duration)}</span>
              </div>
            </>
          ) : (
            <div>
              <h1 className="text-lg font-bold text-gray-500">Tidak ada lagu</h1>
              <p className="text-gray-600 text-sm mt-0.5">Belum ada lagu yang sedang diputar</p>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
