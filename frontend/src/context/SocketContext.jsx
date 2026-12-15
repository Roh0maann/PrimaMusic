import { createContext, useContext, useEffect, useRef, useState, useCallback } from 'react'
import { io } from 'socket.io-client'
import api from '../services/api'
import { useAuth } from './AuthContext'

const SocketContext = createContext(null)

const SOCKET_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000'

export function SocketProvider({ children }) {
  const { user } = useAuth()
  const socketRef = useRef(null)
  const [playerState, setPlayerState] = useState({
    status: 'IDLE',
    track: null,
    queue_item_id: null,
    requested_by: null,
    elapsed_seconds: 0,
    source: 'IDLE',
  })
  const [queue, setQueue] = useState([])
  const [notifications, setNotifications] = useState([])
  const [adminSignal, setAdminSignal] = useState(0)

  const dismissNotification = useCallback((id) => {
    setNotifications((prev) => prev.filter((n) => n.id !== id))
  }, [])

  const refreshPublicState = useCallback(async () => {
    try {
      const [qRes, pRes] = await Promise.all([api.get('/queue'), api.get('/player/current')])
      setQueue(qRes.data?.data || [])
      if (pRes.data?.data) {
        setPlayerState(pRes.data.data)
      }
    } catch (err) {
      console.error('[SocketContext] Failed to load initial state:', err)
    }
  }, [])

  useEffect(() => {
    refreshPublicState()
  }, [refreshPublicState])

  useEffect(() => {
    const token = localStorage.getItem('primamusic_token')
    const socket = io(SOCKET_URL, {
      transports: ['polling', 'websocket'],
      withCredentials: true,
      auth: token ? { token } : {},
    })
    socketRef.current = socket

    socket.on('queue:updated', (payload) => {
      setQueue(payload?.queue || [])
    })

    socket.on('player:state', (payload) => {
      if (payload) {
        setPlayerState({
          status: payload.status || 'IDLE',
          track: payload.track || null,
          queue_item_id: payload.queue_item_id || null,
          requested_by: payload.requested_by || null,
          elapsed_seconds: payload.elapsed_seconds || 0,
          source: payload.source || 'IDLE',
        })
      }
    })

    socket.on('request:status', (payload) => {
      if (!payload) return
      const id = `${payload.request_id}-${Date.now()}`
      setNotifications((prev) => [{ id, ...payload }, ...prev].slice(0, 5))
    })

    socket.on('admin:requests', () => {
      setAdminSignal((s) => s + 1)
    })

    return () => {
      socket.disconnect()
    }
  }, [user?._id, user?.role])

  return (
    <SocketContext.Provider
      value={{
        socket: socketRef.current,
        playerState,
        nowPlaying: playerState.track,
        queue,
        notifications,
        dismissNotification,
        adminSignal,
        refreshPublicState,
      }}
    >
      {children}
    </SocketContext.Provider>
  )
}

export const useSocket = () => useContext(SocketContext)
