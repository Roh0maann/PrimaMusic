import { useState, useCallback, useEffect } from 'react'
import api from '../lib/api'

export function useQuota(user) {
  const [quota, setQuota] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const refreshQuota = useCallback(async () => {
    setError('')
    try {
      if (!user) {
        await api.post('/guest/session').catch(() => {})
      }
      const { data } = await api.get('/quota')
      setQuota(data?.data || null)
    } catch (err) {
      setError(err.response?.data?.message || 'Gagal memuat informasi kuota.')
    } finally {
      setLoading(false)
    }
  }, [user])

  useEffect(() => {
    refreshQuota()
  }, [refreshQuota])

  return { quota, loading, error, refreshQuota }
}
