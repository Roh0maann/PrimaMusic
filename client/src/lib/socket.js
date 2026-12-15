import { io } from 'socket.io-client'

export function createSocketConnection(token = null) {
  const url = import.meta.env.VITE_SOCKET_URL || import.meta.env.VITE_API_URL || undefined

  return io(url, {
    transports: ['polling', 'websocket'],
    withCredentials: true,
    auth: token ? { token } : {},
  })
}
