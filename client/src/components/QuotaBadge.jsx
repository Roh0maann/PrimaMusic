import { Link } from 'react-router-dom'
import Button from './Button'

export default function QuotaBadge({ quota, isLoggedIn }) {
  if (!quota) return null

  const isGuestExhausted = !isLoggedIn && quota.actor_type === 'GUEST' && quota.remaining <= 0

  return (
    <div className="space-y-3">
      {!quota.request_open && (
        <div className="px-5 py-3.5 rounded-[var(--radius-cards-sm)] bg-[var(--color-solar-wash)] text-[var(--text-ink)] text-[14px] font-medium">
          {quota.closed_message || 'Request lagu sedang ditutup sementara.'}
        </div>
      )}

      <div className="px-5 py-3 rounded-[var(--radius-cards-sm)] bg-[var(--bg-card)] flex flex-wrap items-center justify-between gap-3 text-[14px] text-[var(--text-graphite)]">
        <div className="flex flex-wrap items-center gap-2">
          <span className="px-3 py-0.5 rounded-[var(--radius-tags)] bg-[var(--color-lavender-wash)] text-[var(--text-ink)] text-[12px] font-medium">
            {isLoggedIn ? 'Mode Mahasiswa' : 'Mode Guest'}
          </span>
          <span>
            Sisa kuota hari ini:{' '}
            <span
              className={
                quota.remaining > 0
                  ? 'text-[var(--color-iris-blue)] font-medium'
                  : 'text-[var(--status-danger)] font-medium'
              }
            >
              {quota.remaining} / {quota.limit}
            </span>
          </span>
        </div>
        {quota.cooldown_remaining_seconds > 0 && (
          <span className="px-3 py-0.5 rounded-[var(--radius-tags)] bg-[var(--color-peach-wash)] text-[var(--text-ink)] text-[12px] font-medium">
            Cooldown: {Math.ceil(quota.cooldown_remaining_seconds / 60)} menit lagi
          </span>
        )}
      </div>

      {isGuestExhausted && (
        <div className="px-6 py-4 rounded-[var(--radius-cards-sm)] bg-[var(--color-powder-blue)] text-[14px] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <span className="text-[var(--text-ink)]">
            Kuota Guest ({quota.limit} lagu/hari) sudah habis. Masuk atau daftar akun Mahasiswa untuk kuota lebih besar.
          </span>
          <div className="flex items-center gap-2 flex-shrink-0">
            <Link to="/login">
              <Button variant="secondary" size="sm">
                Masuk
              </Button>
            </Link>
            <Link to="/register">
              <Button variant="primary" size="sm">
                Daftar
              </Button>
            </Link>
          </div>
        </div>
      )}
    </div>
  )
}
