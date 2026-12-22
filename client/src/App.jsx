import { BrowserRouter, Routes, Route, Navigate, Outlet } from 'react-router-dom'
import { AuthProvider } from './context/AuthContext'
import { SocketProvider } from './context/SocketContext'
import { ThemeProvider } from './context/ThemeContext'
import { useAuth } from './hooks/useSocket'
import Home from './pages/Home'
import RequestPage from './pages/Request'
import Login from './pages/Login'
import Register from './pages/Register'
import MyRequests from './pages/MyRequests'
import Profile from './pages/Profile'
import PlayerPage from './pages/Player'
import AdminOverview from './pages/admin/Overview'
import AdminModeration from './pages/admin/Moderation'
import AdminQueue from './pages/admin/Queue'
import AdminPlaylist from './pages/admin/Playlist'
import AdminBlacklist from './pages/admin/Blacklist'
import AdminSettings from './pages/admin/Settings'
import AdminHistory from './pages/admin/History'
import AdminMiniPlayer from './components/AdminMiniPlayer'

function RequireAuth({ roles }) {
  const { user } = useAuth()
  if (!user) return <Navigate to="/login" replace />
  if (roles && !roles.includes(user.role)) return <Navigate to="/" replace />
  return <Outlet />
}

function AdminShell() {
  return (
    <>
      <Outlet />
      <AdminMiniPlayer />
    </>
  )
}

function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <SocketProvider>
          <BrowserRouter>
            <Routes>
              <Route path="/" element={<Home />} />
              <Route path="/request" element={<RequestPage />} />
              <Route path="/student" element={<Navigate to="/request" replace />} />
              <Route path="/login" element={<Login />} />
              <Route path="/register" element={<Register />} />
              <Route path="/my-requests" element={<MyRequests />} />

              <Route element={<RequireAuth />}>
                <Route path="/profile" element={<Profile />} />
              </Route>

              <Route element={<RequireAuth roles={['ADMIN']} />}>
                <Route path="/player" element={<PlayerPage />} />
                <Route element={<AdminShell />}>
                  <Route path="/admin" element={<AdminOverview />} />
                  <Route path="/admin/moderation" element={<AdminModeration />} />
                  <Route path="/admin/queue" element={<AdminQueue />} />
                  <Route path="/admin/playlist" element={<AdminPlaylist />} />
                  <Route path="/admin/blacklist" element={<AdminBlacklist />} />
                  <Route path="/admin/settings" element={<AdminSettings />} />
                  <Route path="/admin/history" element={<AdminHistory />} />
                </Route>
              </Route>

              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </BrowserRouter>
        </SocketProvider>
      </AuthProvider>
    </ThemeProvider>
  )
}

export default App
