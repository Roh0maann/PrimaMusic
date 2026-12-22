import { Navigate } from 'react-router-dom'
import { useAuth } from '../hooks/useSocket'
import Landing from './Landing'
import Dashboard from './Dashboard'

export default function Home() {
  const { user } = useAuth()
  if (!user) return <Landing />
  if (user.role === 'ADMIN') return <Navigate to="/admin" replace />
  return <Dashboard />
}
