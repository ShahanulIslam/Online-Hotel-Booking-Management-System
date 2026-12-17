import { createContext, useContext, useEffect, useMemo, useState } from 'react'
import {
  AUTH_UNAUTHORIZED_EVENT,
  getMe,
  login as apiLogin,
  register as apiRegister,
} from '../services/api.js'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('mockUser'))
    } catch {
      return null
    }
  })
  const [token, setToken] = useState(() => localStorage.getItem('token'))
  const [loading, setLoading] = useState(Boolean(localStorage.getItem('token')))

  useEffect(() => {
    let active = true

    async function restoreSession() {
      if (!token) {
        setLoading(false)
        return
      }

      try {
        const response = await getMe()
        if (active) setUser(response.data.user)
      } catch {
        if (active) {
          localStorage.removeItem('token')
          localStorage.removeItem('mockUser')
          setToken(null)
          setUser(null)
        }
      } finally {
        if (active) setLoading(false)
      }
    }

    restoreSession()
    return () => {
      active = false
    }
  }, [token])

  useEffect(() => {
    function handleUnauthorized() {
      setToken(null)
      setUser(null)
      setLoading(false)
    }

    window.addEventListener(AUTH_UNAUTHORIZED_EVENT, handleUnauthorized)
    return () => window.removeEventListener(AUTH_UNAUTHORIZED_EVENT, handleUnauthorized)
  }, [])

  async function login(credentials) {
    const response = await apiLogin(credentials)
    const { token: nextToken, user: nextUser } = response.data
    localStorage.setItem('token', nextToken)
    localStorage.setItem('mockUser', JSON.stringify(nextUser))
    setToken(nextToken)
    setUser(nextUser)
    return nextUser
  }

  async function register(payload) {
    const response = await apiRegister(payload)
    const { token: nextToken, user: nextUser } = response.data
    localStorage.setItem('token', nextToken)
    localStorage.setItem('mockUser', JSON.stringify(nextUser))
    setToken(nextToken)
    setUser(nextUser)
    return nextUser
  }

  function logout() {
    localStorage.removeItem('token')
    localStorage.removeItem('mockUser')
    setToken(null)
    setUser(null)
  }

  const value = useMemo(
    () => ({ user, token, loading, login, register, logout, isAuthenticated: Boolean(token && user) }),
    [user, token, loading],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) throw new Error('useAuth must be used inside AuthProvider')
  return context
}
