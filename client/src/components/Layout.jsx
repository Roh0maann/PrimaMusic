import { Link, useLocation, useNavigate } from 'react-router-dom'
import { Music2, LogOut, LogIn, UserPlus, Shield, PlaySquare, ClipboardList, Home } from 'lucide-react'
import { useAuth } from '../hooks/useSocket'
import Button from './Button'

export default function Layout({ children }) {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()

  const handleLogout = async () => {
    await logout()
    navigate('/')
  }

  const links = [
    { to: '/', label: 'Beranda', icon: Home },
    { to: '/my-requests', label: 'Request Saya', icon: ClipboardList },
    ...(user?.role === 'ADMIN'
      ? [
          { to: '/admin', label: 'Dasbor Operator', icon: Shield },
          { to: '/player', label: 'Player', icon: PlaySquare },
        ]
      : []),
  ]

  const isActive = (path) =>
    path === '/admin' ? location.pathname.startsWith(path) : location.pathname === path

  const item = 'pm-touch px-3 rounded-[var(--radius-sm)] text-sm font-medium inline-flex items-center gap-2.5'

  return (
    <div className="min-h-screen flex flex-col md:flex-row">
      <aside className="shrink-0 bg-[var(--bg-elevated)] border-b md:border-b-0 md:border-r border-[var(--border-subtle)] p-3 flex flex-wrap items-center gap-2 md:w-60 md:flex-col md:flex-nowrap md:items-stretch md:sticky md:top-0 md:h-screen md:overflow-y-auto md:pb-28">
        <Link to="/" className="pm-touch flex items-center gap-2.5 px-1 md:mb-4">
          <span className="w-9 h-9 rounded-[var(--radius-sm)] bg-[var(--accent-primary)] flex items-center justify-center">
            <Music2 className="w-4 h-4 text-white" />
          </span>
          <span className="text-lg font-bold text-[var(--accent-primary)]">PrimaMusic</span>
        </Link>

        <nav className="flex flex-wrap gap-1 md:flex-col">
          {links.map(({ to, label, icon: Icon }) => (
            <Link
              key={to}
              to={to}
              className={`${item} ${
                isActive(to)
                  ? 'bg-[var(--accent-primary)] text-white'
                  : 'text-[var(--text-secondary)] hover:bg-[var(--bg-surface-hover)]'
              }`}
            >
              <Icon className="w-4 h-4" />
              {label}
            </Link>
          ))}
        </nav>

        <div className="ml-auto flex items-center gap-2 md:ml-0 md:mt-auto md:flex-col md:items-stretch">
          {user ? (
            <>
              <span className="hidden md:block text-xs text-[var(--text-muted)] px-1">
                {user.name}
                {user.student_id ? ` (${user.student_id})` : ''}
              </span>
              <Button variant="ghost" size="sm" onClick={handleLogout} title="Logout">
                <LogOut className="w-4 h-4" />
                Logout
              </Button>
            </>
          ) : (
            <>
              <Link to="/login" className={`${item} justify-center border border-[var(--border-strong)]`}>
                <LogIn className="w-4 h-4" />
                Masuk
              </Link>
              <Link to="/register" className={`${item} justify-center bg-[var(--accent-primary)] text-white`}>
                <UserPlus className="w-4 h-4" />
                Daftar
              </Link>
            </>
          )}
        </div>
      </aside>

      <main className="pm-container flex-1 min-w-0 py-5 sm:py-6 pb-28">{children}</main>
    </div>
  )
}
