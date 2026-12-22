import { useState, useEffect, useCallback } from 'react'
import { Link } from 'react-router-dom'
import { Play, Pause, SkipForward, RotateCw } from 'lucide-react'
import api from '../../lib/api'
import { useSocket } from '../../hooks/useSocket'
import AdminLayout from './AdminLayout'
import NowPlaying from '../../components/NowPlaying'
import QueueList from '../../components/QueueList'
import Card from '../../components/Card'
import Button from '../../components/Button'

export default function Overview() {
  const { playerState, queue, queueLoading, queueError, adminSignal, refreshPublicState } =
    useSocket()
  const [pendingCount, setPendingCount] = useState(0)
  const [error, setError] = useState('')

  const fetchPendingCount = useCallback(async () => {
    try {
      const { data } = await api.get('/admin/requests')
      setPendingCount((data?.data || []).length)
    } catch {
      // Ignore
    }
  }, [])

  useEffect(() => {
    fetchPendingCount()
  }, [fetchPendingCount, adminSignal])

  const handleControl = async (endpoint) => {
    if (endpoint === 'play' || endpoint === 'resume') {
      window.dispatchEvent(new Event('primamusic:activate-player'))
    }
    setError('')
    try {
      await api.post(`/player/${endpoint}`)
      await refreshPublicState()
    } catch (err) {
      setError(err.response?.data?.message || `Gagal menjalankan ${endpoint}.`)
    }
  }

  return (
    <AdminLayout>
      <div className="space-y-8">
        {error && (
          <div className="px-5 py-3.5 rounded-[var(--radius-cards-sm)] bg-[var(--status-danger-bg)] text-[var(--status-danger)] text-[14px]">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div
            className="rounded-[var(--radius-cards)] p-7 flex items-center justify-between gap-3"
            style={{ backgroundColor: 'var(--color-solar-wash)' }}
          >
            <div>
              <p className="text-[13px] text-[var(--text-graphite)]">Request Menunggu</p>
              <p className="pm-heading-lg mt-0.5 text-[var(--text-ink)]">{pendingCount}</p>
            </div>
            <Link to="/admin/moderation">
              <Button variant="primary" size="sm">
                Moderasi
              </Button>
            </Link>
          </div>

          <div
            className="rounded-[var(--radius-cards)] p-7 flex items-center justify-between gap-3"
            style={{ backgroundColor: 'var(--color-powder-blue)' }}
          >
            <div>
              <p className="text-[13px] text-[var(--text-graphite)]">Lagu dalam Antrean</p>
              <p className="pm-heading-lg mt-0.5 text-[var(--text-ink)]">{queue.length}</p>
            </div>
            <Link to="/admin/queue">
              <Button variant="secondary" size="sm">
                Kelola
              </Button>
            </Link>
          </div>

          <Card padding="p-6" className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-1.5">
              {playerState?.status === 'PAUSED' ? (
                <Button size="sm" onClick={() => handleControl('resume')}>
                  <RotateCw className="w-3.5 h-3.5" /> Resume
                </Button>
              ) : (
                <Button
                  size="sm"
                  onClick={() => handleControl('play')}
                  disabled={playerState?.status === 'PLAYING'}
                >
                  <Play className="w-3.5 h-3.5" /> Play
                </Button>
              )}
              <Button
                variant="secondary"
                size="sm"
                onClick={() => handleControl('pause')}
                disabled={playerState?.status !== 'PLAYING'}
                aria-label="Pause"
              >
                <Pause className="w-3.5 h-3.5" />
              </Button>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => handleControl('skip')}
                disabled={playerState?.status === 'IDLE'}
                aria-label="Skip"
              >
                <SkipForward className="w-3.5 h-3.5" />
              </Button>
            </div>
            <Link to="/player">
              <Button variant="secondary" size="sm">
                Buka Player
              </Button>
            </Link>
          </Card>
        </div>

        <NowPlaying playerState={playerState} showWhenIdle />

        <QueueList
          queue={queue}
          loading={queueLoading}
          error={queueError}
          onRetry={refreshPublicState}
        />
      </div>
    </AdminLayout>
  )
}
