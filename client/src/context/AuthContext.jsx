import { useState, useEffect } from 'react'
import api from '../lib/api'
import { AuthContext } from './contexts'

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('primamusic_user')) || null
    } catch {
      return null
    }
  })

  useEffect(() => {
    const token = localStorage.getItem('primamusic_token')
    if (!token) return
    api.get('/auth/me').catch((err) => {
      if (err.response?.status === 401) {
        localStorage.removeItem('primamusic_token')
        localStorage.removeItem('primamusic_user')
        setUser(null)
      }
    })
  }, [])

  const login = (userData) => {
    localStorage.setItem('primamusic_user', JSON.stringify(userData))
    localStorage.setItem('primamusic_token', userData.token)
    setUser(userData)
  }

  const updateUser = (partialUser) => {
    setUser((prev) => {
      if (!prev) return prev
      const next = { ...prev, ...partialUser }
      localStorage.setItem('primamusic_user', JSON.stringify(next))
      return next
    })
  }

  const logout = async () => {
    try {
      if (localStorage.getItem('primamusic_token')) {
        await api.post('/auth/logout')
      }
    } catch {
      // Ignore logout API failures during client cleanup
    } finally {
      localStorage.removeItem('primamusic_user')
      localStorage.removeItem('primamusic_token')
      setUser(null)
    }
  }

  return (
    <AuthContext.Provider value={{ user, login, updateUser, logout }}>
      {children}
    </AuthContext.Provider>
  )
}
