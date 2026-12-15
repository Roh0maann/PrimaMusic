import { useContext } from 'react'
import { SocketContext } from '../context/SocketContext'
import { AuthContext } from '../context/AuthContext'

export function useSocket() {
  return useContext(SocketContext)
}

export function useAuth() {
  return useContext(AuthContext)
}
