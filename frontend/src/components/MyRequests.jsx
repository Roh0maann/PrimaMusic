import { Music2, ClipboardList } from 'lucide-react'

const STATUS_CONFIG = {
  PENDING:      { label: 'Menunggu',    cls: 'bg-yellow-500/20 text-yellow-400 border-yellow-500/30' },
  NEEDS_REVIEW: { label: 'Direview',    cls: 'bg-orange-500/20 text-orange-400 border-orange-500/30' },
  APPROVED:     { label: 'Disetujui',   cls: 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30' },
  QUEUED:       { label: 'Dalam Antrian', cls: 'bg-blue-500/20 text-blue-400 border-blue-500/30' },
  PLAYING:      { label: 'Diputar',     cls: 'bg-violet-500/20 text-violet-400 border-violet-500/30' },
  PLAYED:       { label: 'Selesai',     cls: 'bg-gray-500/20 text-gray-400 border-gray-500/30' },
  REJECTED:     { label: 'Ditolak',     cls: 'bg-red-500/20 text-red-400 border-red-500/30' },
  SKIPPED:      { label: 'Diskip',      cls: 'bg-gray-500/20 text-gray-400 border-gray-500/30' },
  CANCELLED:    { label: 'Dibatalkan',  cls: 'bg-gray-500/20 text-gray-400 border-gray-500/30' },
}

export default function MyRequests({ requests }) {
  return (
    <div className="bg-white/5 backdrop-blur border border-white/10 rounded-2xl overflow-hidden">
      <div className="px-4 py-3.5 border-b border-white/5 flex items-center gap-2">
        <ClipboardList className="w-4 h-4 text-violet-400" />
        <h2 className="font-semibold text-white text-sm">Request Saya</h2>
        {requests.length > 0 && (
          <span className="ml-auto text-xs text-gray-500">{requests.length} request</span>
        )}
      </div>

      {requests.length === 0 ? (
        <div className="text-center py-10 text-gray-600 text-sm">
          Belum ada request. Cari lagu di atas!
        </div>
      ) : (
        <ul className="divide-y divide-white/5 max-h-80 overflow-y-auto">
          {requests.map((req) => {
            const status = STATUS_CONFIG[req.status] || STATUS_CONFIG.PENDING
            return (
              <li key={req._id} className="flex items-center gap-3 px-4 py-3 hover:bg-white/5 transition-colors">
                {req.track_id?.cover ? (
                  <img src={req.track_id.cover} alt="" className="w-10 h-10 rounded-lg object-cover flex-shrink-0" />
                ) : (
                  <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-violet-800 to-fuchsia-900 flex items-center justify-center flex-shrink-0">
                    <Music2 className="w-4 h-4 text-white/40" />
                  </div>
                )}
                <div className="flex-1 min-w-0">
                  <p className="font-medium text-white text-sm truncate">{req.track_id?.title}</p>
                  <p className="text-gray-400 text-xs truncate">{req.track_id?.artist}</p>
                </div>
                <span className={`flex-shrink-0 text-xs px-2.5 py-1 rounded-full border font-medium ${status.cls}`}>
                  {status.label}
                </span>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
