export default function PrimaLogo({ showText = true, size = 'md' }) {
  const iconSize = size === 'sm' ? 'w-6 h-6' : size === 'lg' ? 'w-10 h-10' : 'w-8 h-8'
  const textSize = size === 'sm' ? 'text-[16px]' : size === 'lg' ? 'text-[24px]' : 'text-[18px]'

  return (
    <span className="inline-flex items-center gap-2.5 select-none">
      {/* Geometric P + play-triangle cutout faithful to PrimaMusic brand logo */}
      <svg
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={`${iconSize} flex-shrink-0`}
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="pm-logo-grad" x1="16" y1="6" x2="56" y2="59" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#479dff" />
            <stop offset="100%" stopColor="#0069e0" />
          </linearGradient>
        </defs>
        <path
          fillRule="evenodd"
          clipRule="evenodd"
          d="M16 10C16 7.79086 17.7909 6 20 6H34C46.1503 6 56 15.8497 56 28C56 40.1503 46.1503 50 34 50H26V54C26 56.7614 23.7614 59 21 59C18.2386 59 16 56.7614 16 54V10ZM27.5 18.2C26.6716 17.7217 25.636 18.3195 25.636 19.2761V36.7239C25.636 37.6805 26.6716 38.2783 27.5 37.8L42.61 29.0761C43.4384 28.5978 43.4384 27.4022 42.61 26.9239L27.5 18.2Z"
          fill="url(#pm-logo-grad)"
        />
      </svg>

      {showText && (
        <span
          className={`${textSize} font-medium tracking-[-0.02em] leading-none`}
          style={{ fontFamily: 'var(--font-aeonik)' }}
        >
          <span className="text-[var(--text-ink)]">Prima</span>
          <span className="text-[var(--color-iris-blue)]">Music</span>
        </span>
      )}
    </span>
  )
}
