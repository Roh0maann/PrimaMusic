import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { AuthProvider } from './context/AuthContext'
import { SocketProvider } from './context/SocketContext'
import { useAuth } from './hooks/useSocket'
import Home from './pages/Home'
import Login from './pages/Login'
import Register from './pages/Register'
import MyRequests from './pages/MyRequests'
import PlayerPage from './pages/Player'
import AdminOverview from './pages/admin/Overview'
import AdminModeration from './pages/admin/Moderation'
import AdminQueue from './pages/admin/Queue'
import AdminPlaylist from './pages/admin/Playlist'
import AdminBlacklist from './pages/admin/Blacklist'
import AdminSettings from './pages/admin/Settings'
import AdminHistory from './pages/admin/History'

function RequireAuth({ children, roles }) {
  const { user } = useAuth()
  if (!user) return <Navigate to="/login" replace />
  if (roles && !roles.includes(user.role)) return <Navigate to="/" replace />
  return children
}

function App() {
  return (
    <AuthProvider>
      <SocketProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/student" element={<Navigate to="/" replace />} />
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />
            <Route path="/my-requests" element={<MyRequests />} />
            <Route
              path="/player"
              element={
                <RequireAuth roles={['ADMIN']}>
                  <PlayerPage />
                </RequireAuth>
              }
            />
            <Route
              path="/admin"
              element={
                <RequireAuth roles={['ADMIN']}>
                  <AdminOverview />
                </RequireAuth>
              }
            />
            <Route
              path="/admin/moderation"
              element={
                <RequireAuth roles={['ADMIN']}>
                  <AdminModeration />
                </RequireAuth>
              }
            />
            <Route
              path="/admin/queue"
              element={
                <RequireAuth roles={['ADMIN']}>
                  <AdminQueue />
                </RequireAuth>
              }
            />
            <Route
              path="/admin/playlist"
              element={
                <RequireAuth roles={['ADMIN']}>
                  <AdminPlaylist />
                </RequireAuth>
              }
            />
            <Route
              path="/admin/blacklist"
              element={
                <RequireAuth roles={['ADMIN']}>
                  <AdminBlacklist />
                </RequireAuth>
              }
            />
            <Route
              path="/admin/settings"
              element={
                <RequireAuth roles={['ADMIN']}>
                  <AdminSettings />
                </RequireAuth>
              }
            />
            <Route
              path="/admin/history"
              element={
                <RequireAuth roles={['ADMIN']}>
                  <AdminHistory />
                </RequireAuth>
              }
            />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </SocketProvider>
    </AuthProvider>
  )
}

export default App
