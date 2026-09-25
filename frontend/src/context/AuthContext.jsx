import { createContext, useContext, useState, useEffect } from 'react'
import api from '../services/api'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('primamusic_user')) || null
    } catch {
      return null
    }
  })

  const login = (userData) => {
    localStorage.setItem('primamusic_user', JSON.stringify(userData))
    localStorage.setItem('primamusic_token', userData.token)
    setUser(userData)
  }

  const logout = () => {
    localStorage.removeItem('primamusic_user')
    localStorage.removeItem('primamusic_token')
    setUser(null)
  }

  return (
    <AuthContext.Provider value={{ user, login, logout }}>
      {children}
    </AuthContext.Provider>
  )
}

export const useAuth = () => useContext(AuthContext)
