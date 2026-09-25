import { Search, X } from 'lucide-react'

export default function SearchBar({ value, onChange }) {
  return (
    <div className="relative">
      <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500 pointer-events-none" />
      <input
        id="track-search"
        type="text"
        value={value}
        onChange={e => onChange(e.target.value)}
        placeholder="Cari judul lagu atau artis..."
        className="w-full bg-white/5 border border-white/10 hover:border-white/20 focus:border-violet-500 text-white placeholder-gray-600 rounded-2xl pl-11 pr-10 py-3.5 text-sm focus:outline-none focus:ring-2 focus:ring-violet-500/30 transition-all"
      />
      {value && (
        <button
          onClick={() => onChange('')}
          className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-500 hover:text-white transition-colors"
        >
          <X className="w-4 h-4" />
        </button>
      )}
    </div>
  )
}
