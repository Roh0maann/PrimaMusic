import { useContext } from 'react'
import { SocketContext, AuthContext } from '../context/contexts'

export function useSocket() {
  return useContext(SocketContext)
}

export function useAuth() {
  return useContext(AuthContext)
}
