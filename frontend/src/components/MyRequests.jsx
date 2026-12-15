import { Music2, ClipboardList, XCircle } from 'lucide-react'

const STATUS_CONFIG = {
  PENDING:      { label: 'Menunggu',       cls: 'bg-yellow-500/20 text-yellow-400 border-yellow-500/30' },
  NEEDS_REVIEW: { label: 'Perlu Review',   cls: 'bg-orange-500/20 text-orange-400 border-orange-500/30' },
  APPROVED:     { label: 'Disetujui',      cls: 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30' },
  QUEUED:       { label: 'Dalam Antrean',  cls: 'bg-blue-500/20 text-blue-400 border-blue-500/30' },
  PLAYING:      { label: 'Diputar',        cls: 'bg-violet-500/20 text-violet-400 border-violet-500/30' },
  PLAYED:       { label: 'Selesai',        cls: 'bg-gray-500/20 text-gray-400 border-gray-500/30' },
  REJECTED:     { label: 'Ditolak',        cls: 'bg-red-500/20 text-red-400 border-red-500/30' },
  SKIPPED:      { label: 'Diskip',         cls: 'bg-gray-500/20 text-gray-400 border-gray-500/30' },
  CANCELLED:    { label: 'Dibatalkan',     cls: 'bg-gray-500/20 text-gray-400 border-gray-500/30' },
}

const CANCELLABLE_STATUSES = ['PENDING', 'NEEDS_REVIEW', 'APPROVED', 'QUEUED']

export default function MyRequests({ requests, onCancel, cancellingId }) {
  return (
    <div className="bg-white/5 backdrop-blur border border-white/10 rounded-2xl overflow-hidden">
      <div className="px-4 py-3.5 border-b border-white/5 flex items-center gap-2">
        <ClipboardList className="w-4 h-4 text-violet-400" />
        <h2 className="font-semibold text-white text-sm">Request Saya</h2>
        {requests.length > 0 && (
          <span className="ml-auto text-xs text-gray-400">{requests.length} request</span>
        )}
      </div>

      {requests.length === 0 ? (
        <div className="text-center py-8 text-gray-500 text-sm">
          Belum ada request pada sesi ini. Cari lagu di atas!
        </div>
      ) : (
        <ul className="divide-y divide-white/5 max-h-80 overflow-y-auto">
          {requests.map((req) => {
            const status = STATUS_CONFIG[req.status] || STATUS_CONFIG.PENDING
            const canCancel = CANCELLABLE_STATUSES.includes(req.status)
            return (
              <li key={req._id} className="flex items-center gap-3 px-4 py-3 hover:bg-white/5 transition-colors">
                {req.track_id?.thumbnail ? (
                  <img
                    src={req.track_id.thumbnail}
                    alt={req.track_id.title}
                    className="w-10 h-10 rounded-lg object-cover flex-shrink-0"
                  />
                ) : (
                  <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-violet-800 to-fuchsia-900 flex items-center justify-center flex-shrink-0">
                    <Music2 className="w-4 h-4 text-white/40" />
                  </div>
                )}
                <div className="flex-1 min-w-0">
                  <p className="font-medium text-white text-sm truncate">{req.track_id?.title}</p>
                  <p className="text-gray-400 text-xs truncate">{req.track_id?.channel}</p>
                  {req.moderation_reason && req.status === 'REJECTED' && (
                    <p className="text-red-400/90 text-[11px] truncate mt-0.5">
                      Alasan: {req.moderation_reason}
                    </p>
                  )}
                </div>
                <div className="flex items-center gap-2 flex-shrink-0">
                  <span className={`text-xs px-2.5 py-1 rounded-full border font-medium ${status.cls}`}>
                    {status.label}
                  </span>
                  {canCancel && onCancel && (
                    <button
                      onClick={() => onCancel(req._id)}
                      disabled={cancellingId === req._id}
                      title="Batalkan request"
                      className="p-1.5 rounded-lg text-gray-400 hover:text-red-400 hover:bg-red-500/10 transition-colors disabled:opacity-40"
                    >
                      <XCircle className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
