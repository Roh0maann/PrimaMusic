/* Dimensional pastel clay-style music illustrations floating in the sky canvas */

export function VinylClayIllustration({ className = 'w-28 h-28' }) {
  return (
    <svg viewBox="0 0 140 140" fill="none" className={className} aria-hidden="true">
      <defs>
        <radialGradient id="vinyl-body" cx="35%" cy="30%" r="70%">
          <stop offset="0%" stopColor="#e4ccff" />
          <stop offset="65%" stopColor="#b99aff" />
          <stop offset="100%" stopColor="#7c5ce6" />
        </radialGradient>
        <radialGradient id="vinyl-center" cx="35%" cy="30%" r="70%">
          <stop offset="0%" stopColor="#70b4ff" />
          <stop offset="100%" stopColor="#0069e0" />
        </radialGradient>
      </defs>
      <circle cx="70" cy="70" r="58" fill="url(#vinyl-body)" />
      <circle cx="70" cy="70" r="44" stroke="rgba(255,255,255,0.4)" strokeWidth="2" />
      <circle cx="70" cy="70" r="32" stroke="rgba(255,255,255,0.28)" strokeWidth="1.5" />
      <circle cx="70" cy="70" r="22" fill="url(#vinyl-center)" />
      <circle cx="70" cy="70" r="7" fill="#fafdff" />
      <path d="M35 38C45 27 58 22 72 22" stroke="rgba(255,255,255,0.65)" strokeWidth="4" strokeLinecap="round" />
    </svg>
  )
}

export function HeadphonesClayIllustration({ className = 'w-28 h-28' }) {
  return (
    <svg viewBox="0 0 140 140" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="hp-band" x1="25" y1="20" x2="115" y2="90" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#72c2ff" />
          <stop offset="100%" stopColor="#0069e0" />
        </linearGradient>
        <linearGradient id="hp-cup" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#d3f6e3" />
          <stop offset="100%" stopColor="#8ce3b9" />
        </linearGradient>
      </defs>
      <path
        d="M28 76V66C28 42.804 46.804 24 70 24C93.196 24 112 42.804 112 66V76"
        stroke="url(#hp-band)"
        strokeWidth="14"
        strokeLinecap="round"
      />
      <rect x="16" y="68" width="24" height="40" rx="12" fill="url(#hp-cup)" />
      <rect x="100" y="68" width="24" height="40" rx="12" fill="url(#hp-cup)" />
      <rect x="21" y="75" width="7" height="24" rx="3.5" fill="rgba(255,255,255,0.7)" />
      <rect x="105" y="75" width="7" height="24" rx="3.5" fill="rgba(255,255,255,0.7)" />
    </svg>
  )
}

export function NoteClayIllustration({ className = 'w-20 h-20' }) {
  return (
    <svg viewBox="0 0 100 100" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="note-grad" x1="20" y1="15" x2="80" y2="85" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#ffe599" />
          <stop offset="100%" stopColor="#ffb38a" />
        </linearGradient>
      </defs>
      <path
        d="M42 22V66.5C38.8 64.6 34.8 63.8 30.8 64.7C23.5 66.3 18.8 72.7 20.4 79.1C22 85.5 29.2 89.4 36.5 87.8C43.1 86.3 47.6 80.9 47.5 75.1V37.5L74 31V58.5C70.8 56.6 66.8 55.8 62.8 56.7C55.5 58.3 50.8 64.7 52.4 71.1C54 77.5 61.2 81.4 68.5 79.8C75.1 78.3 79.5 72.9 79.5 67.1V17.5C79.5 14.3 76.5 12 73.4 12.8L46.1 19.6C43.7 20.2 42 21 42 22Z"
        fill="url(#note-grad)"
      />
      <circle cx="33" cy="75" r="3.5" fill="rgba(255,255,255,0.65)" />
      <circle cx="65" cy="67" r="3.5" fill="rgba(255,255,255,0.65)" />
    </svg>
  )
}

export function EqualizerBars({ className = '' }) {
  const bars = [
    { h: '65%', delay: '0ms' },
    { h: '100%', delay: '180ms' },
    { h: '45%', delay: '340ms' },
    { h: '85%', delay: '120ms' },
    { h: '55%', delay: '260ms' },
  ]
  return (
    <span className={`inline-flex items-end gap-[3px] h-4 ${className}`} aria-hidden="true">
      {bars.map((bar, idx) => (
        <span
          key={idx}
          className="w-[3px] rounded-full bg-[var(--color-iris-blue)] pm-eq-bar"
          style={{ height: bar.h, animationDelay: bar.delay }}
        />
      ))}
    </span>
  )
}

export function WaveformOrnament({ className = 'w-full max-w-md h-8' }) {
  const heights = [6, 12, 18, 10, 22, 14, 26, 16, 10, 20, 28, 14, 8, 18, 24, 12, 16, 8, 14, 6]
  return (
    <div className={`flex items-center justify-center gap-1.5 ${className}`} aria-hidden="true">
      {heights.map((h, i) => (
        <span
          key={i}
          className="w-[3px] rounded-full bg-[var(--color-sky-blue)]/35"
          style={{ height: `${h}px` }}
        />
      ))}
    </div>
  )
}
