import { ListMusic, Music2, Clock } from 'lucide-react'

function formatDurationSeconds(sec) {
  const totalSec = Math.max(0, Math.floor(sec || 0))
  const m = Math.floor(totalSec / 60)
  const s = totalSec % 60
  return `${m}:${s.toString().padStart(2, '0')}`
}

export default function PublicQueueList({ queue }) {
  return (
    <div className="bg-white/5 backdrop-blur border border-white/10 rounded-2xl overflow-hidden">
      <div className="px-4 py-3.5 border-b border-white/5 flex items-center gap-2">
        <ListMusic className="w-4 h-4 text-fuchsia-400" />
        <h2 className="font-semibold text-white text-sm">Antrean Lagu (Live Queue)</h2>
        <span className="ml-auto text-xs text-gray-400">{queue.length} lagu</span>
      </div>

      {queue.length === 0 ? (
        <div className="text-center py-8 text-gray-500 text-sm">
          Antrean kosong. Campus Playlist akan diputar otomatis saat queue kosong.
        </div>
      ) : (
        <ul className="divide-y divide-white/5 max-h-80 overflow-y-auto">
          {queue.map((item, idx) => {
            const requesterName =
              item.request_id?.user_id?.name || (item.request_id?.guest_id ? 'Guest' : 'Admin')
            return (
              <li key={item._id} className="flex items-center gap-3 px-4 py-3 hover:bg-white/5 transition-colors">
                <span className="text-xs font-bold text-violet-400 w-5 text-center flex-shrink-0">
                  {idx + 1}
                </span>
                {item.track_id?.thumbnail ? (
                  <img
                    src={item.track_id.thumbnail}
                    alt={item.track_id.title}
                    className="w-10 h-10 rounded-lg object-cover flex-shrink-0"
                  />
                ) : (
                  <div className="w-10 h-10 rounded-lg bg-white/10 flex items-center justify-center flex-shrink-0">
                    <Music2 className="w-4 h-4 text-white/40" />
                  </div>
                )}
                <div className="flex-1 min-w-0">
                  <p className="font-medium text-white text-sm truncate">{item.track_id?.title}</p>
                  <p className="text-gray-400 text-xs truncate">
                    {item.track_id?.channel} · <span className="text-gray-500">{requesterName}</span>
                  </p>
                </div>
                <span className="flex items-center gap-1 text-xs text-gray-400 font-mono flex-shrink-0">
                  <Clock className="w-3 h-3" />
                  {formatDurationSeconds(item.track_id?.duration)}
                </span>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
