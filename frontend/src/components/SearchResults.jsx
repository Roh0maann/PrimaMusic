import { Music2, Clock, Loader2, Plus } from 'lucide-react'

function formatDuration(ms) {
  const totalSec = Math.floor((ms || 0) / 1000)
  const m = Math.floor(totalSec / 60)
  const s = totalSec % 60
  return `${m}:${s.toString().padStart(2, '0')}`
}

export default function SearchResults({ results, searching, onRequest }) {
  if (searching) {
    return (
      <div className="flex items-center justify-center py-8 gap-3 text-violet-400">
        <Loader2 className="w-5 h-5 animate-spin" />
        <span className="text-sm">Mencari lagu...</span>
      </div>
    )
  }

  if (results.length === 0) {
    return (
      <div className="text-center py-8 text-gray-500 text-sm">
        Lagu tidak ditemukan. Coba kata kunci lain.
      </div>
    )
  }

  return (
    <div className="bg-white/5 backdrop-blur border border-white/10 rounded-2xl overflow-hidden">
      <div className="px-4 py-3 border-b border-white/5">
        <p className="text-xs text-gray-500">{results.length} hasil ditemukan</p>
      </div>
      <ul className="divide-y divide-white/5 max-h-96 overflow-y-auto">
        {results.map((track) => (
          <li key={track.provider_track_id} className="flex items-center gap-3 px-4 py-3 hover:bg-white/5 transition-colors group">
            {track.cover ? (
              <img src={track.cover} alt={track.title} className="w-11 h-11 rounded-lg object-cover flex-shrink-0" />
            ) : (
              <div className="w-11 h-11 rounded-lg bg-gradient-to-br from-violet-800 to-fuchsia-900 flex items-center justify-center flex-shrink-0">
                <Music2 className="w-5 h-5 text-white/40" />
              </div>
            )}
            <div className="flex-1 min-w-0">
              <p className="font-medium text-white text-sm truncate flex items-center gap-2">
                {track.title}
                {track.explicit && (
                  <span className="text-[10px] px-1.5 py-0.5 bg-red-500/20 text-red-400 rounded border border-red-500/30">E</span>
                )}
              </p>
              <p className="text-gray-400 text-xs truncate">{track.artist}</p>
              <div className="flex items-center gap-1 text-gray-600 text-xs mt-0.5">
                <Clock className="w-3 h-3" />
                {formatDuration(track.duration)}
              </div>
            </div>
            <button
              id={`request-${track._id || track.provider_track_id}`}
              onClick={() => onRequest(track)}
              className="flex-shrink-0 flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-violet-600/20 hover:bg-violet-600/40 text-violet-300 hover:text-white text-xs font-medium border border-violet-500/20 hover:border-violet-500/50 transition-all opacity-0 group-hover:opacity-100 sm:opacity-100"
            >
              <Plus className="w-3.5 h-3.5" />
              Request
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}
