import { useState, useEffect, useCallback } from 'react'
import { Link } from 'react-router-dom'
import { Play, Pause, SkipForward, RotateCw, PlaySquare, CheckSquare, ListOrdered } from 'lucide-react'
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
      <div className="space-y-5">
        {error && (
          <div className="px-4 py-3 rounded-[var(--radius-md)] bg-[var(--status-danger-bg)] border border-[var(--status-danger)]/35 text-[var(--status-danger)] text-sm">
            {error}
          </div>
        )}

        <NowPlaying playerState={playerState} />

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Card className="flex items-center justify-between gap-3">
            <div>
              <p className="text-xs text-[var(--text-muted)]">Request Menunggu</p>
              <p className="text-2xl font-bold text-[var(--status-warning)]">{pendingCount}</p>
            </div>
            <Link to="/admin/moderation">
              <Button variant="secondary" size="sm">
                <CheckSquare className="w-4 h-4" />
                Moderasi
              </Button>
            </Link>
          </Card>

          <Card className="flex items-center justify-between gap-3">
            <div>
              <p className="text-xs text-[var(--text-muted)]">Lagu dalam Antrean</p>
              <p className="text-2xl font-bold text-[var(--accent-primary)]">{queue.length}</p>
            </div>
            <Link to="/admin/queue">
              <Button variant="secondary" size="sm">
                <ListOrdered className="w-4 h-4" />
                Kelola
              </Button>
            </Link>
          </Card>

          <Card className="flex flex-wrap items-center justify-between gap-2">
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
              >
                <Pause className="w-3.5 h-3.5" />
              </Button>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => handleControl('skip')}
                disabled={playerState?.status === 'IDLE'}
              >
                <SkipForward className="w-3.5 h-3.5" />
              </Button>
            </div>
            <Link to="/player">
              <Button variant="secondary" size="sm">
                <PlaySquare className="w-4 h-4" /> Buka Player
              </Button>
            </Link>
          </Card>
        </div>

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
