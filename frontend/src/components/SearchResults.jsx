import { Music2, Clock, Loader2, Plus } from 'lucide-react'

function formatDurationSeconds(sec) {
  const totalSec = Math.max(0, Math.floor(sec || 0))
  const m = Math.floor(totalSec / 60)
  const s = totalSec % 60
  return `${m}:${s.toString().padStart(2, '0')}`
}

export default function SearchResults({ results, searching, onRequest, requestingId, requestDisabled }) {
  if (searching) {
    return (
      <div className="flex items-center justify-center py-8 gap-3 text-violet-400">
        <Loader2 className="w-5 h-5 animate-spin" />
        <span className="text-sm">Mencari lagu di YouTube...</span>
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
        <p className="text-xs text-gray-400">{results.length} hasil ditemukan dari YouTube</p>
      </div>
      <ul className="divide-y divide-white/5 max-h-96 overflow-y-auto">
        {results.map((track) => {
          const isSending = requestingId === track.video_id
          return (
            <li
              key={track.video_id}
              className="flex items-center gap-3 px-4 py-3 hover:bg-white/5 transition-colors group"
            >
              {track.thumbnail ? (
                <img
                  src={track.thumbnail}
                  alt={track.title}
                  className="w-12 h-12 rounded-lg object-cover flex-shrink-0"
                />
              ) : (
                <div className="w-12 h-12 rounded-lg bg-gradient-to-br from-violet-800 to-fuchsia-900 flex items-center justify-center flex-shrink-0">
                  <Music2 className="w-5 h-5 text-white/40" />
                </div>
              )}
              <div className="flex-1 min-w-0">
                <p className="font-medium text-white text-sm truncate">{track.title}</p>
                <p className="text-gray-400 text-xs truncate">{track.channel}</p>
                <div className="flex items-center gap-1 text-gray-500 text-xs mt-0.5 font-mono">
                  <Clock className="w-3 h-3" />
                  {track.duration ? formatDurationSeconds(track.duration) : '--:--'}
                </div>
              </div>
              <button
                id={`request-${track.video_id}`}
                onClick={() => onRequest(track)}
                disabled={isSending || requestDisabled}
                className="flex-shrink-0 flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-violet-600/25 hover:bg-violet-600/50 text-violet-200 hover:text-white text-xs font-medium border border-violet-500/30 hover:border-violet-400 transition-all disabled:opacity-40 disabled:cursor-not-allowed"
              >
                {isSending ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Plus className="w-3.5 h-3.5" />
                )}
                {isSending ? 'Mengirim...' : 'Request'}
              </button>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
