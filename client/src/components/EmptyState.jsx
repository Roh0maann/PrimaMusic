import { Loader2, AlertCircle, Inbox } from 'lucide-react'
import Button from './Button'

export default function EmptyState({
  variant = 'empty', // 'loading' | 'empty' | 'error'
  title,
  description,
  onRetry,
}) {
  if (variant === 'loading') {
    return (
      <div className="flex flex-col items-center justify-center py-8 px-4 text-center text-[var(--text-muted)] gap-2.5">
        <Loader2 className="w-6 h-6 animate-spin text-[var(--accent-primary)]" />
        <p className="text-sm">{title || 'Memuat data...'}</p>
      </div>
    )
  }

  if (variant === 'error') {
    return (
      <div className="flex flex-col items-center justify-center py-8 px-4 text-center gap-3">
        <AlertCircle className="w-7 h-7 text-[var(--status-danger)]" />
        <div className="space-y-1">
          <p className="text-sm font-semibold text-[var(--text-primary)]">
            {title || 'Terjadi kesalahan'}
          </p>
          {description && (
            <p className="text-xs text-[var(--text-muted)] max-w-sm">{description}</p>
          )}
        </div>
        {onRetry && (
          <Button variant="secondary" size="sm" onClick={onRetry}>
            Coba Lagi
          </Button>
        )}
      </div>
    )
  }

  return (
    <div className="flex flex-col items-center justify-center py-8 px-4 text-center text-[var(--text-muted)] gap-2">
      <Inbox className="w-6 h-6 opacity-60" />
      <p className="text-sm font-medium text-[var(--text-secondary)]">
        {title || 'Belum ada data'}
      </p>
      {description && <p className="text-xs max-w-sm">{description}</p>}
    </div>
  )
}
