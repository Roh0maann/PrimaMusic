export default function Button({
  children,
  variant = 'primary',
  size = 'md',
  className = '',
  type = 'button',
  ...props
}) {
  const base =
    'pm-touch inline-flex items-center justify-center gap-2 font-semibold transition-all disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer'

  const variants = {
    primary:
      'bg-[var(--accent-primary)] hover:bg-[var(--accent-primary-hover)] text-[var(--text-primary)] shadow-md',
    secondary:
      'bg-[var(--bg-surface)] hover:bg-[var(--bg-surface-hover)] text-[var(--text-primary)] border border-[var(--border-subtle)]',
    danger:
      'bg-[var(--status-danger-bg)] hover:bg-[var(--status-danger)] text-[var(--status-danger)] hover:text-white border border-[var(--status-danger)]/30',
    ghost: 'bg-transparent hover:bg-[var(--bg-surface)] text-[var(--text-secondary)]',
  }

  const sizes = {
    sm: 'px-3 py-2 text-xs rounded-[var(--radius-sm)]',
    md: 'px-4 py-2.5 text-sm rounded-[var(--radius-md)]',
    lg: 'px-6 py-3 text-base rounded-[var(--radius-md)]',
  }

  return (
    <button
      type={type}
      className={`${base} ${variants[variant] || variants.primary} ${sizes[size] || sizes.md} ${className}`}
      {...props}
    >
      {children}
    </button>
  )
}
