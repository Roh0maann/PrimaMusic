import { Link } from 'react-router-dom'
import { Sparkles, Lock, AlertTriangle } from 'lucide-react'

export default function QuotaBanner({ quota, isLoggedIn }) {
  if (!quota) return null

  const isGuestExhausted = !isLoggedIn && quota.actor_type === 'GUEST' && quota.remaining <= 0

  return (
    <div className="space-y-2.5">
      {!quota.request_open && (
        <div className="px-4 py-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-300 text-sm flex items-center gap-2.5">
          <Lock className="w-4 h-4 flex-shrink-0" />
          <span>{quota.closed_message || 'Request lagu sedang ditutup.'}</span>
        </div>
      )}

      <div className="px-4 py-3 rounded-xl bg-white/5 border border-white/10 flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm">
        <div className="flex items-center gap-2 text-gray-300">
          <Sparkles className="w-4 h-4 text-violet-400 flex-shrink-0" />
          <span>
            Mode <strong className="text-white">{isLoggedIn ? 'Mahasiswa' : 'Guest'}</strong> · Sisa kuota hari ini:{' '}
            <strong className={quota.remaining > 0 ? 'text-emerald-400' : 'text-red-400'}>
              {quota.remaining} / {quota.limit}
            </strong>
          </span>
        </div>
        {quota.cooldown_remaining_seconds > 0 && (
          <span className="text-amber-300 text-xs">
            Cooldown: {Math.ceil(quota.cooldown_remaining_seconds / 60)} menit lagi
          </span>
        )}
      </div>

      {isGuestExhausted && (
        <div className="px-4 py-3.5 rounded-xl bg-gradient-to-r from-violet-600/20 to-fuchsia-600/20 border border-violet-500/40 text-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5 text-violet-100">
            <AlertTriangle className="w-4 h-4 text-amber-300 flex-shrink-0 mt-0.5" />
            <span>
              Kuota Guest ({quota.limit} lagu/hari) sudah habis. Login atau daftar akun Mahasiswa untuk mendapat kuota lebih besar!
            </span>
          </div>
          <div className="flex items-center gap-2 flex-shrink-0">
            <Link
              to="/login"
              className="px-3 py-1.5 rounded-lg bg-violet-600 hover:bg-violet-500 text-white text-xs font-semibold transition-colors"
            >
              Login
            </Link>
            <Link
              to="/register"
              className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white text-xs font-semibold transition-colors"
            >
              Daftar
            </Link>
          </div>
        </div>
      )}
    </div>
  )
}
