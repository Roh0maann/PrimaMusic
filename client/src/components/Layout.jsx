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

  const isActive = (path) => location.pathname === path

  return (
    <div className="min-h-screen flex flex-col">
      <header className="sticky top-0 z-50 bg-[var(--bg-header)] backdrop-blur-xl border-b border-[var(--border-subtle)]">
        <div className="pm-container py-2.5 flex flex-wrap items-center justify-between gap-2">
          <Link to="/" className="pm-touch flex items-center gap-2.5 pr-2">
            <div className="w-9 h-9 rounded-[var(--radius-md)] bg-gradient-to-br from-[var(--accent-primary)] to-[var(--accent-secondary)] flex items-center justify-center">
              <Music2 className="w-4 h-4 text-white" />
            </div>
            <div>
              <span className="font-bold text-[var(--text-primary)] block leading-tight">
                PrimaMusic
              </span>
              <span className="hidden sm:block text-[11px] text-[var(--text-muted)]">
                Campus Music Request
              </span>
            </div>
          </Link>

          <nav className="flex flex-wrap items-center gap-1.5 sm:gap-2">
            <Link
              to="/"
              className={`pm-touch px-3 rounded-[var(--radius-sm)] text-xs font-medium inline-flex items-center gap-1.5 transition-colors ${
                isActive('/')
                  ? 'bg-[var(--accent-soft)] text-[var(--text-primary)]'
                  : 'text-[var(--text-secondary)] hover:bg-[var(--bg-surface)]'
              }`}
            >
              <Home className="w-4 h-4" />
              <span>Beranda</span>
            </Link>

            <Link
              to="/my-requests"
              className={`pm-touch px-3 rounded-[var(--radius-sm)] text-xs font-medium inline-flex items-center gap-1.5 transition-colors ${
                isActive('/my-requests')
                  ? 'bg-[var(--accent-soft)] text-[var(--text-primary)]'
                  : 'text-[var(--text-secondary)] hover:bg-[var(--bg-surface)]'
              }`}
            >
              <ClipboardList className="w-4 h-4" />
              <span>Request Saya</span>
            </Link>

            {user ? (
              <>
                {user.role === 'ADMIN' && (
                  <>
                    <Link
                      to="/admin"
                      className={`pm-touch px-3 rounded-[var(--radius-sm)] text-xs font-medium inline-flex items-center gap-1.5 transition-colors ${
                        location.pathname.startsWith('/admin')
                          ? 'bg-[var(--accent-primary)] text-white'
                          : 'bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:bg-[var(--bg-surface-hover)]'
                      }`}
                    >
                      <Shield className="w-4 h-4" />
                      <span>Admin</span>
                    </Link>
                    <Link
                      to="/player"
                      className={`pm-touch px-3 rounded-[var(--radius-sm)] text-xs font-medium inline-flex items-center gap-1.5 transition-colors ${
                        isActive('/player')
                          ? 'bg-[var(--accent-secondary)] text-white'
                          : 'bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:bg-[var(--bg-surface-hover)]'
                      }`}
                    >
                      <PlaySquare className="w-4 h-4" />
                      <span>Player</span>
                    </Link>
                  </>
                )}

                <span className="hidden md:inline text-xs text-[var(--text-muted)] px-2">
                  {user.name}
                  {user.student_id ? ` (${user.student_id})` : ''}
                </span>

                <Button variant="ghost" size="sm" onClick={handleLogout} title="Logout">
                  <LogOut className="w-4 h-4" />
                  <span className="hidden sm:inline">Logout</span>
                </Button>
              </>
            ) : (
              <>
                <Link to="/login">
                  <Button variant="secondary" size="sm">
                    <LogIn className="w-3.5 h-3.5" />
                    Masuk
                  </Button>
                </Link>
                <Link to="/register">
                  <Button size="sm">
                    <UserPlus className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">Daftar</span>
                  </Button>
                </Link>
              </>
            )}
          </nav>
        </div>
      </header>

      <main className="pm-container flex-1 py-5 sm:py-6 pb-16">{children}</main>
    </div>
  )
}
