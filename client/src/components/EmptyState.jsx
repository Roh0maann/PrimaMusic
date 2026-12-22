import { Loader2 } from 'lucide-react'
import Button from './Button'

export default function EmptyState({
  variant = 'empty', // 'loading' | 'empty' | 'error'
  title,
  description,
  onRetry,
}) {
  if (variant === 'loading') {
    return (
      <div className="flex flex-col items-center justify-center py-10 px-4 text-center text-[var(--text-graphite)] gap-2.5">
        <Loader2 className="w-5 h-5 animate-spin text-[var(--color-iris-blue)]" strokeWidth={1.75} />
        <p className="text-[14px]">{title || 'Memuat data...'}</p>
      </div>
    )
  }

  if (variant === 'error') {
    return (
      <div className="flex flex-col items-center justify-center py-10 px-4 text-center gap-3">
        <div className="space-y-1">
          <p className="text-[15px] font-medium text-[var(--text-ink)]">
            {title || 'Terjadi kesalahan'}
          </p>
          {description && (
            <p className="text-[13px] text-[var(--text-fog)] max-w-sm">{description}</p>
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
    <div className="flex flex-col items-center justify-center py-10 px-4 text-center text-[var(--text-fog)] gap-1.5">
      <p className="text-[15px] font-medium text-[var(--text-ink)]">
        {title || 'Belum ada data'}
      </p>
      {description && <p className="text-[13px] text-[var(--text-graphite)] max-w-sm">{description}</p>}
    </div>
  )
}
