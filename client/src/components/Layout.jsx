import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { Sun, Moon, Menu, X, User, Settings, LogOut, ChevronDown } from 'lucide-react'
import { useAuth, useTheme } from '../hooks/useSocket'
import PrimaLogo from './PrimaLogo'
import Button from './Button'
import LivePlayerBar from './LivePlayerBar'

const LANDING_LINKS = [
  { label: 'Fitur', href: '#fitur' },
  { label: 'Cara Kerja', href: '#cara-kerja' },
  { label: 'Keunggulan', href: '#keunggulan' },
  { label: 'FAQ', href: '#faq' },
]

export default function Layout({ children, landingMode = false }) {
  const { user, logout } = useAuth()
  const { theme, toggleTheme } = useTheme()
  const navigate = useNavigate()
  const location = useLocation()
  const [mobileOpen, setMobileOpen] = useState(false)
  const [profileMenuOpen, setProfileMenuOpen] = useState(false)

  const handleLogout = async () => {
    await logout()
    setMobileOpen(false)
    navigate('/')
  }

  const isActive = (path) => location.pathname === path
  const showLandingNav = landingMode && !user
  const isAdmin = user?.role === 'ADMIN'
  const homePath = isAdmin ? '/admin' : '/'

  const navLinkClass = (active) =>
    `text-[15px] font-medium tracking-[-0.01em] transition-colors inline-flex items-center gap-1.5 ${
      active ? 'text-[var(--text-ink)]' : 'text-[var(--text-graphite)] hover:text-[var(--text-ink)]'
    }`

  const initials = user?.name
    ? user.name
        .split(' ')
        .slice(0, 2)
        .map((n) => n[0]?.toUpperCase())
        .join('')
    : ''

  return (
    <div className="min-h-screen flex flex-col bg-[var(--bg-canvas)] text-[var(--text-ink)]">
      <header className="sticky top-0 z-50 bg-[var(--bg-canvas)]/90 backdrop-blur-md">
        <div className="pm-container h-20 flex items-center justify-between gap-4">
          {/* Left: Logo */}
          <Link
            to={homePath}
            className="hover:opacity-85 transition-opacity flex-shrink-0"
            title={isAdmin ? 'Panel Admin' : user ? 'Dashboard' : 'Beranda PrimaMusic'}
          >
            <PrimaLogo size="md" />
          </Link>

          {/* Center: Context-Aware Navigation */}
          <nav className="hidden md:flex items-center gap-7">
            {showLandingNav ? (
              <>
                {LANDING_LINKS.map((item) => (
                  <a key={item.href} href={item.href} className={navLinkClass(false)}>
                    {item.label}
                  </a>
                ))}
                <Link to="/request" className={navLinkClass(isActive('/request'))}>
                  Mode Guest
                </Link>
              </>
            ) : isAdmin ? (
              <>
                <Link
                  to="/admin"
                  className={navLinkClass(location.pathname.startsWith('/admin'))}
                >
                  {location.pathname.startsWith('/admin') && (
                    <span className="w-1.5 h-1.5 rounded-full bg-[var(--color-iris-blue)]" />
                  )}
                  Admin
                </Link>
                <Link to="/player" className={navLinkClass(isActive('/player'))}>
                  {isActive('/player') && (
                    <span className="w-1.5 h-1.5 rounded-full bg-[var(--color-iris-blue)]" />
                  )}
                  Player
                </Link>
              </>
            ) : (
              <>
                <Link to="/" className={navLinkClass(isActive('/'))}>
                  {isActive('/') && (
                    <span className="w-1.5 h-1.5 rounded-full bg-[var(--color-iris-blue)]" />
                  )}
                  Beranda
                </Link>
                <Link to="/request" className={navLinkClass(isActive('/request'))}>
                  {isActive('/request') && (
                    <span className="w-1.5 h-1.5 rounded-full bg-[var(--color-iris-blue)]" />
                  )}
                  Ajukan Lagu
                </Link>
                <Link to="/my-requests" className={navLinkClass(isActive('/my-requests'))}>
                  {isActive('/my-requests') && (
                    <span className="w-1.5 h-1.5 rounded-full bg-[var(--color-iris-blue)]" />
                  )}
                  Request Saya
                </Link>
              </>
            )}
          </nav>

          {/* Right: Theme Toggle + Auth / Profile */}
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === 'dark' ? 'Aktifkan mode terang' : 'Aktifkan mode gelap'}
              title={theme === 'dark' ? 'Mode Terang' : 'Mode Gelap'}
              className="w-10 h-10 rounded-[var(--radius-pill)] bg-[var(--bg-card)] border border-[var(--border-hairline)] flex items-center justify-center text-[var(--text-ink)] hover:bg-[var(--bg-hover)] transition-colors cursor-pointer"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            <div className="hidden md:flex items-center gap-2.5">
              {user ? (
                <div
                  className="relative group"
                  onMouseEnter={() => setProfileMenuOpen(true)}
                  onMouseLeave={() => setProfileMenuOpen(false)}
                >
                  <button
                    type="button"
                    onClick={() => setProfileMenuOpen((v) => !v)}
                    aria-label={`Menu profil ${user.name}`}
                    aria-expanded={profileMenuOpen}
                    className={`inline-flex items-center gap-1.5 pl-1 pr-2.5 py-1 rounded-[var(--radius-pill)] bg-[var(--bg-card)] border border-[var(--border-hairline)] hover:border-[var(--border-strong)] transition-all cursor-pointer ${
                      isActive('/profile') ? 'ring-2 ring-[var(--color-iris-blue)]' : ''
                    }`}
                  >
                    <span className="w-8 h-8 rounded-full bg-[var(--color-powder-blue)] text-[var(--text-ink)] text-[12px] font-semibold flex items-center justify-center">
                      {initials}
                    </span>
                    <ChevronDown
                      className={`w-3.5 h-3.5 text-[var(--text-graphite)] transition-transform duration-200 ${
                        profileMenuOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>

                  {/* Hover / Click Dropdown */}
                  <div
                    className={`absolute right-0 top-full pt-2 w-60 z-50 transition-all duration-150 ${
                      profileMenuOpen
                        ? 'opacity-100 visible translate-y-0'
                        : 'opacity-0 invisible -translate-y-1 pointer-events-none'
                    }`}
                  >
                    <div className="pm-card p-2 border border-[var(--border-hairline)] shadow-[var(--shadow-lg)] space-y-1">
                      <div className="px-3 py-2.5 border-b border-[var(--border-hairline)]">
                        <p className="text-[14px] font-medium text-[var(--text-ink)] truncate">
                          {user.name}
                        </p>
                        <p className="text-[12px] text-[var(--text-fog)] truncate">
                          {user.student_id ? `NIM ${user.student_id}` : user.email}
                        </p>
                      </div>

                      <Link
                        to="/profile"
                        onClick={() => setProfileMenuOpen(false)}
                        className="flex items-center gap-2.5 px-3 py-2 rounded-[var(--radius-cards-sm)] text-[14px] text-[var(--text-ink)] hover:bg-[var(--bg-hover)] transition-colors"
                      >
                        <User className="w-4 h-4 text-[var(--text-graphite)]" />
                        Profil Saya
                      </Link>

                      <Link
                        to="/profile#pengaturan"
                        onClick={() => setProfileMenuOpen(false)}
                        className="flex items-center gap-2.5 px-3 py-2 rounded-[var(--radius-cards-sm)] text-[14px] text-[var(--text-ink)] hover:bg-[var(--bg-hover)] transition-colors"
                      >
                        <Settings className="w-4 h-4 text-[var(--text-graphite)]" />
                        Pengaturan & Sandi
                      </Link>

                      <div className="pt-1 mt-1 border-t border-[var(--border-hairline)]">
                        <button
                          type="button"
                          onClick={() => {
                            setProfileMenuOpen(false)
                            handleLogout()
                          }}
                          className="w-full flex items-center gap-2.5 px-3 py-2 rounded-[var(--radius-cards-sm)] text-[14px] font-medium text-[var(--status-danger)] hover:bg-[var(--status-danger-bg)] transition-colors cursor-pointer"
                        >
                          <LogOut className="w-4 h-4" />
                          Keluar
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                <>
                  <Link
                    to="/login"
                    className="text-[15px] font-medium text-[var(--text-graphite)] hover:text-[var(--text-ink)] px-2 transition-colors"
                  >
                    Masuk
                  </Link>
                  <Link to="/register">
                    <Button variant="primary" size="sm">
                      Daftar
                    </Button>
                  </Link>
                </>
              )}
            </div>

            <button
              type="button"
              onClick={() => setMobileOpen((v) => !v)}
              aria-label="Toggle menu"
              className="md:hidden w-10 h-10 rounded-[var(--radius-pill)] bg-[var(--bg-card)] border border-[var(--border-hairline)] flex items-center justify-center text-[var(--text-ink)] cursor-pointer"
            >
              {mobileOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {/* Mobile Drawer */}
        {mobileOpen && (
          <div className="md:hidden pm-container pb-5">
            <div className="pm-card p-5 space-y-4 border border-[var(--border-hairline)]">
              <div className="flex flex-col gap-3">
                {showLandingNav ? (
                  <>
                    {LANDING_LINKS.map((item) => (
                      <a
                        key={item.href}
                        href={item.href}
                        onClick={() => setMobileOpen(false)}
                        className={navLinkClass(false)}
                      >
                        {item.label}
                      </a>
                    ))}
                    <Link
                      to="/request"
                      onClick={() => setMobileOpen(false)}
                      className={navLinkClass(isActive('/request'))}
                    >
                      Coba Mode Guest
                    </Link>
                  </>
                ) : isAdmin ? (
                  <>
                    <Link
                      to="/admin"
                      onClick={() => setMobileOpen(false)}
                      className={navLinkClass(location.pathname.startsWith('/admin'))}
                    >
                      Admin
                    </Link>
                    <Link
                      to="/player"
                      onClick={() => setMobileOpen(false)}
                      className={navLinkClass(isActive('/player'))}
                    >
                      Player
                    </Link>
                    <Link
                      to="/profile"
                      onClick={() => setMobileOpen(false)}
                      className={navLinkClass(isActive('/profile'))}
                    >
                      Profil ({user.name})
                    </Link>
                  </>
                ) : (
                  <>
                    <Link
                      to="/"
                      onClick={() => setMobileOpen(false)}
                      className={navLinkClass(isActive('/'))}
                    >
                      Beranda
                    </Link>
                    <Link
                      to="/request"
                      onClick={() => setMobileOpen(false)}
                      className={navLinkClass(isActive('/request'))}
                    >
                      Ajukan Lagu
                    </Link>
                    <Link
                      to="/my-requests"
                      onClick={() => setMobileOpen(false)}
                      className={navLinkClass(isActive('/my-requests'))}
                    >
                      Request Saya
                    </Link>
                    {user && (
                      <>
                        <Link
                          to="/profile"
                          onClick={() => setMobileOpen(false)}
                          className={`${navLinkClass(isActive('/profile'))} min-h-[40px]`}
                        >
                          Profil ({user.name})
                        </Link>
                        <Link
                          to="/profile#pengaturan"
                          onClick={() => setMobileOpen(false)}
                          className={`${navLinkClass(false)} min-h-[40px]`}
                        >
                          Pengaturan &amp; Sandi
                        </Link>
                      </>
                    )}
                  </>
                )}
              </div>

              <div className="pt-3 border-t border-[var(--border-hairline)] flex items-center gap-3">
                {user ? (
                  <Button variant="primary" size="sm" onClick={handleLogout} className="w-full">
                    Keluar
                  </Button>
                ) : (
                  <>
                    <Link to="/login" onClick={() => setMobileOpen(false)} className="flex-1">
                      <Button variant="secondary" size="sm" className="w-full">
                        Masuk
                      </Button>
                    </Link>
                    <Link to="/register" onClick={() => setMobileOpen(false)} className="flex-1">
                      <Button variant="primary" size="sm" className="w-full">
                        Daftar
                      </Button>
                    </Link>
                  </>
                )}
              </div>
            </div>
          </div>
        )}
      </header>

      <main className="pm-container flex-1 py-6 sm:py-10 pb-8 sm:pb-12">{children}</main>

      <footer className="pm-container pt-4 sm:pt-8 pb-28 sm:pb-24">
        <div className="pm-card p-8 sm:p-10 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
          <div className="space-y-1.5">
            <PrimaLogo size="sm" />
            <p className="text-[14px] text-[var(--text-graphite)]">
              Sistem request & pemutaran musik kampus bersama.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-6 text-[14px] font-medium text-[var(--text-graphite)]">
            {showLandingNav ? (
              <>
                {LANDING_LINKS.map((item) => (
                  <a
                    key={item.href}
                    href={item.href}
                    className="hover:text-[var(--text-ink)] transition-colors"
                  >
                    {item.label}
                  </a>
                ))}
                <Link to="/request" className="hover:text-[var(--text-ink)] transition-colors">
                  Mode Guest
                </Link>
              </>
            ) : isAdmin ? (
              <>
                <Link to="/admin" className="hover:text-[var(--text-ink)] transition-colors">
                  Panel Admin
                </Link>
                <Link to="/player" className="hover:text-[var(--text-ink)] transition-colors">
                  Player
                </Link>
                <Link to="/profile" className="hover:text-[var(--text-ink)] transition-colors">
                  Profil
                </Link>
              </>
            ) : (
              <>
                <Link to="/" className="hover:text-[var(--text-ink)] transition-colors">
                  Beranda
                </Link>
                <Link to="/request" className="hover:text-[var(--text-ink)] transition-colors">
                  Ajukan Lagu
                </Link>
                <Link to="/my-requests" className="hover:text-[var(--text-ink)] transition-colors">
                  Request Saya
                </Link>
                {user && (
                  <Link to="/profile" className="hover:text-[var(--text-ink)] transition-colors">
                    Profil
                  </Link>
                )}
              </>
            )}
          </div>
        </div>
      </footer>

      <LivePlayerBar />
    </div>
  )
}
