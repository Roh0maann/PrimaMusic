export default function Button({
  children,
  variant = 'primary',
  size = 'md',
  className = '',
  type = 'button',
  ...props
}) {
  const base =
    'inline-flex items-center justify-center gap-2 font-medium tracking-[-0.01em] transition-all disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer select-none whitespace-nowrap'

  const variants = {
    primary:
      'bg-[var(--cta-bg)] hover:bg-[var(--cta-bg-hover)] text-[var(--cta-text)] shadow-[var(--cta-shadow)] rounded-[var(--radius-pill)]',
    secondary:
      'bg-[var(--bg-card)] hover:bg-[var(--bg-hover)] text-[var(--text-ink)] border border-[var(--border-hairline)] rounded-[var(--radius-pill)]',
    danger:
      'bg-[var(--status-danger-bg)] hover:opacity-90 text-[var(--status-danger)] rounded-[var(--radius-pill)]',
    ghost:
      'bg-transparent hover:bg-[var(--bg-hover)] text-[var(--text-graphite)] hover:text-[var(--text-ink)] rounded-[var(--radius-pill)]',
  }

  const sizes = {
    sm: 'px-4 py-2 text-[14px] min-h-[36px]',
    md: 'px-6 py-2.5 text-[15px] min-h-[42px]',
    lg: 'px-8 py-3 text-[16px] min-h-[48px]',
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
