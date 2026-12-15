import { Search, X } from 'lucide-react'

export default function SearchBar({ value, onChange, placeholder = 'Cari judul lagu atau channel YouTube...' }) {
  return (
    <div className="relative">
      <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--text-muted)] pointer-events-none" />
      <input
        id="track-search"
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="pm-touch w-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] hover:border-[var(--border-strong)] focus:border-[var(--accent-primary)] text-[var(--text-primary)] placeholder-[var(--text-muted)] rounded-[var(--radius-lg)] pl-11 pr-11 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-[var(--accent-soft)] transition-all"
      />
      {value && (
        <button
          type="button"
          onClick={() => onChange('')}
          aria-label="Hapus pencarian"
          className="pm-touch absolute right-1 top-1/2 -translate-y-1/2 flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors"
        >
          <X className="w-4 h-4" />
        </button>
      )}
    </div>
  )
}
