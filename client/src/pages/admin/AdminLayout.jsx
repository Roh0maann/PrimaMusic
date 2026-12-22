import { Link, useLocation } from 'react-router-dom'
import Layout from '../../components/Layout'

const ADMIN_LINKS = [
  { to: '/admin', label: 'Ringkasan', exact: true },
  { to: '/admin/moderation', label: 'Moderasi' },
  { to: '/admin/queue', label: 'Antrean' },
  { to: '/admin/playlist', label: 'Playlist' },
  { to: '/admin/blacklist', label: 'Blacklist' },
  { to: '/admin/settings', label: 'Pengaturan' },
  { to: '/admin/history', label: 'Riwayat & Audit' },
]

export default function AdminLayout({ children }) {
  const location = useLocation()

  return (
    <Layout>
      <div className="space-y-8">
        <nav className="flex flex-wrap gap-2">
          {ADMIN_LINKS.map((item) => {
            const active = item.exact
              ? location.pathname === item.to
              : location.pathname.startsWith(item.to)
            return (
              <Link
                key={item.to}
                to={item.to}
                className={`px-5 py-2 rounded-[var(--radius-pill)] text-[14px] font-medium transition-all ${
                  active
                    ? 'bg-[var(--cta-bg)] text-[var(--cta-text)] shadow-[var(--cta-shadow)]'
                    : 'bg-[var(--bg-card)] text-[var(--text-graphite)] hover:text-[var(--text-ink)] border border-[var(--border-hairline)]'
                }`}
              >
                {item.label}
              </Link>
            )
          })}
        </nav>

        {children}
      </div>
    </Layout>
  )
}
