import { Link } from 'react-router-dom'
import { Sparkles, Lock, AlertTriangle } from 'lucide-react'
import Button from './Button'

export default function QuotaBadge({ quota, isLoggedIn }) {
  if (!quota) return null

  const isGuestExhausted = !isLoggedIn && quota.actor_type === 'GUEST' && quota.remaining <= 0

  return (
    <div className="space-y-3">
      {!quota.request_open && (
        <div className="px-4 py-3 rounded-[var(--radius-md)] bg-[var(--status-warning-bg)] border border-[var(--status-warning)]/30 text-[var(--status-warning)] text-sm flex items-center gap-2.5">
          <Lock className="w-4 h-4 flex-shrink-0" />
          <span>{quota.closed_message || 'Request lagu sedang ditutup.'}</span>
        </div>
      )}

      <div className="px-4 py-3 rounded-[var(--radius-md)] bg-[var(--bg-surface)] border border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm">
        <div className="flex items-center gap-2 text-[var(--text-secondary)]">
          <Sparkles className="w-4 h-4 text-[var(--accent-primary)] flex-shrink-0" />
          <span>
            Mode <strong className="text-[var(--text-primary)]">{isLoggedIn ? 'Mahasiswa' : 'Guest'}</strong> · Sisa kuota hari ini:{' '}
            <strong
              className={
                quota.remaining > 0
                  ? 'text-[var(--status-success)]'
                  : 'text-[var(--status-danger)]'
              }
            >
              {quota.remaining} / {quota.limit}
            </strong>
          </span>
        </div>
        {quota.cooldown_remaining_seconds > 0 && (
          <span className="text-[var(--status-warning)] text-xs font-medium">
            Cooldown: {Math.ceil(quota.cooldown_remaining_seconds / 60)} menit lagi
          </span>
        )}
      </div>

      {isGuestExhausted && (
        <div className="px-4 py-3.5 rounded-[var(--radius-md)] bg-[var(--accent-soft)] border border-[var(--accent-primary)]/40 text-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5 text-[var(--text-primary)]">
            <AlertTriangle className="w-4 h-4 text-[var(--status-warning)] flex-shrink-0 mt-0.5" />
            <span>
              Kuota Guest ({quota.limit} lagu/hari) sudah habis. Login atau daftar akun Mahasiswa untuk mendapat kuota lebih besar!
            </span>
          </div>
          <div className="flex items-center gap-2 flex-shrink-0">
            <Link to="/login">
              <Button size="sm">Login</Button>
            </Link>
            <Link to="/register">
              <Button variant="secondary" size="sm">
                Daftar
              </Button>
            </Link>
          </div>
        </div>
      )}
    </div>
  )
}
