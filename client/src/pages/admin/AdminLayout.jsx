import { Link, useLocation } from 'react-router-dom'
import {
  LayoutDashboard,
  CheckSquare,
  ListOrdered,
  Music2,
  ShieldBan,
  Settings,
  History,
} from 'lucide-react'
import Layout from '../../components/Layout'

const ADMIN_LINKS = [
  { to: '/admin', label: 'Ringkasan', icon: LayoutDashboard, exact: true },
  { to: '/admin/moderation', label: 'Moderasi', icon: CheckSquare },
  { to: '/admin/queue', label: 'Antrean', icon: ListOrdered },
  { to: '/admin/playlist', label: 'Playlist', icon: Music2 },
  { to: '/admin/blacklist', label: 'Blacklist', icon: ShieldBan },
  { to: '/admin/settings', label: 'Pengaturan', icon: Settings },
  { to: '/admin/history', label: 'Riwayat & Audit', icon: History },
]

export default function AdminLayout({ children }) {
  const location = useLocation()

  return (
    <Layout>
      <div className="space-y-5">
        <nav className="flex flex-wrap gap-1.5 border-b border-[var(--border-subtle)] pb-3">
          {ADMIN_LINKS.map((item) => {
            const Icon = item.icon
            const active = item.exact
              ? location.pathname === item.to
              : location.pathname.startsWith(item.to)
            return (
              <Link
                key={item.to}
                to={item.to}
                className={`pm-touch px-3 rounded-[var(--radius-sm)] text-xs sm:text-sm font-medium inline-flex items-center gap-1.5 transition-colors ${
                  active
                    ? 'bg-[var(--accent-primary)] text-white'
                    : 'bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:bg-[var(--bg-surface-hover)]'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{item.label}</span>
              </Link>
            )
          })}
        </nav>

        {children}
      </div>
    </Layout>
  )
}
