import { useContext } from 'react'
import { SocketContext, AuthContext, ThemeContext } from '../context/contexts'

export function useSocket() {
  return useContext(SocketContext)
}

export function useAuth() {
  return useContext(AuthContext)
}

export function useTheme() {
  return useContext(ThemeContext)
}
