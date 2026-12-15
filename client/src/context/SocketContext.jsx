import { createContext, useContext, useEffect, useState, useCallback } from 'react'
import api from '../lib/api'
import { createSocketConnection } from '../lib/socket'
import { AuthContext } from './AuthContext'

export const SocketContext = createContext(null)

export function SocketProvider({ children }) {
  const auth = useContext(AuthContext)
  const user = auth?.user || null

  const [playerState, setPlayerState] = useState({
    status: 'IDLE',
    track: null,
    queue_item_id: null,
    requested_by: null,
    elapsed_seconds: 0,
    source: 'IDLE',
  })
  const [queue, setQueue] = useState([])
  const [queueLoading, setQueueLoading] = useState(true)
  const [queueError, setQueueError] = useState('')
  const [notifications, setNotifications] = useState([])
  const [adminSignal, setAdminSignal] = useState(0)

  const dismissNotification = useCallback((id) => {
    setNotifications((prev) => prev.filter((n) => n.id !== id))
  }, [])

  const refreshPublicState = useCallback(async () => {
    setQueueError('')
    try {
      const [qRes, pRes] = await Promise.all([api.get('/queue'), api.get('/player/current')])
      setQueue(qRes.data?.data || [])
      if (pRes.data?.data) {
        setPlayerState(pRes.data.data)
      }
    } catch (err) {
      setQueueError(err.response?.data?.message || 'Gagal memuat antrean dan status pemutar.')
    } finally {
      setQueueLoading(false)
    }
  }, [])

  useEffect(() => {
    refreshPublicState()
  }, [refreshPublicState])

  useEffect(() => {
    const token = localStorage.getItem('primamusic_token')
    const socket = createSocketConnection(token)

    socket.on('queue:updated', (payload) => {
      setQueue(payload?.queue || [])
      setQueueLoading(false)
      setQueueError('')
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
        playerState,
        nowPlaying: playerState.track,
        queue,
        queueLoading,
        queueError,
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
