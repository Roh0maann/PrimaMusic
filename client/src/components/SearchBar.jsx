import { Search, X } from 'lucide-react'

export default function SearchBar({
  value,
  onChange,
  placeholder = 'Cari judul lagu atau nama artis di YouTube...',
}) {
  return (
    <div className="relative w-full">
      <Search
        className="absolute left-5 top-1/2 -translate-y-1/2 w-5 h-5 text-[var(--text-fog)] pointer-events-none"
        strokeWidth={1.75}
      />
      <input
        id="track-search"
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="w-full bg-[var(--bg-card)] border border-[var(--border-hairline)] hover:border-[var(--border-strong)] focus:border-[var(--color-iris-blue)] text-[var(--text-ink)] placeholder-[var(--text-fog)] rounded-[var(--radius-inputs)] pl-13 pr-12 py-4 text-[16px] font-medium focus:outline-none transition-colors"
      />
      {value && (
        <button
          type="button"
          onClick={() => onChange('')}
          aria-label="Hapus pencarian"
          className="absolute right-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-[var(--radius-pill)] flex items-center justify-center text-[var(--text-graphite)] hover:text-[var(--text-ink)] hover:bg-[var(--bg-hover)] transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      )}
    </div>
  )
}
