import { createContext, useContext, useEffect, useRef, useState } from 'react'
import { io } from 'socket.io-client'

const SocketContext = createContext(null)

const SOCKET_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000'

export function SocketProvider({ children }) {
  const socketRef = useRef(null)
  const [nowPlaying, setNowPlaying] = useState(null)
  const [queue, setQueue] = useState([])

  useEffect(() => {
    const socket = io(SOCKET_URL, { transports: ['websocket'] })
    socketRef.current = socket

    socket.on('connect', () => console.log('[Socket] Connected:', socket.id))
    socket.on('disconnect', () => console.log('[Socket] Disconnected'))

    socket.on('now_playing_changed', (payload) => {
      setNowPlaying(payload.track || null)
    })

    socket.on('queue_updated', (payload) => {
      setQueue(payload.queue || [])
    })

    return () => {
      socket.disconnect()
    }
  }, [])

  return (
    <SocketContext.Provider value={{ socket: socketRef.current, nowPlaying, queue }}>
      {children}
    </SocketContext.Provider>
  )
}

export const useSocket = () => useContext(SocketContext)
