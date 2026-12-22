import { useState, useCallback } from 'react'
import { Play, Pause, SkipForward, RotateCw, Loader2 } from 'lucide-react'
import api from '../lib/api'
import { useSocket } from '../hooks/useSocket'
import Layout from '../components/Layout'
import PlayerEmbed from '../components/Player'
import QueueList from '../components/QueueList'
import Card from '../components/Card'
import Button from '../components/Button'

const YT_ERROR_MESSAGES = {
  2: 'Parameter video tidak valid (kode 2)',
  5: 'Error HTML5 player (kode 5)',
  100: 'Video tidak ditemukan atau privat (kode 100)',
  101: 'Pemilik video menonaktifkan embed (kode 101)',
  150: 'Pemilik video menonaktifkan embed (kode 150)',
}

export default function PlayerPage() {
  const { playerState, queue, queueLoading, queueError, refreshPublicState } = useSocket()

  const [busyAction, setBusyAction] = useState(null)
  const [statusMessage, setStatusMessage] = useState('')
  const [errorLog, setErrorLog] = useState([])

  const track = playerState?.track || null
  const status = playerState?.status || 'IDLE'

  const handleControl = async (endpoint) => {
    if (endpoint === 'play' || endpoint === 'resume') {
      window.dispatchEvent(new Event('primamusic:activate-player'))
    }
    setBusyAction(endpoint)
    setStatusMessage('')
    try {
      await api.post(`/player/${endpoint}`)
      await refreshPublicState()
    } catch (err) {
      setStatusMessage(err.response?.data?.message || `Gagal menjalankan ${endpoint}.`)
    } finally {
      setBusyAction(null)
    }
  }

  const handleEnded = useCallback(async () => {
    try {
      await api.post('/player/ended')
      await refreshPublicState()
    } catch (err) {
      console.error('[CampusPlayer] Failed to report ended:', err)
    }
  }, [refreshPublicState])

  const handlePlayerError = useCallback(
    async (code) => {
      const msg = YT_ERROR_MESSAGES[code] || `YouTube player error (kode ${code})`
      setErrorLog((prev) => [
        { time: new Date().toLocaleTimeString(), video_id: track?.video_id, msg },
        ...prev.slice(0, 9),
      ])
      try {
        await api.post('/player/error', {
          code,
          message: msg,
          video_id: track?.video_id,
        })
        await refreshPublicState()
      } catch (err) {
        console.error('[CampusPlayer] Failed to report error:', err)
      }
    },
    [track?.video_id, refreshPublicState]
  )

  const handlePlayerPlay = useCallback(async () => {
    try {
      await api.post('/player/resume')
      await refreshPublicState()
    } catch {
      // Ignore if state already synced
    }
  }, [refreshPublicState])

  const handlePlayerPause = useCallback(async () => {
    try {
      await api.post('/player/pause')
      await refreshPublicState()
    } catch {
      // Ignore if already synced
    }
  }, [refreshPublicState])

  const handlePlayerSeek = useCallback(
    async (seconds) => {
      try {
        await api.post('/player/seek', { seconds })
        await refreshPublicState()
      } catch (err) {
        console.error('[CampusPlayer] Failed to report seek:', err)
      }
    },
    [refreshPublicState]
  )

  return (
    <Layout>
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-7 space-y-6">
          <div className="pm-iris-frame">
            <PlayerEmbed
              videoId={track?.video_id}
              status={status}
              elapsedSeconds={playerState?.elapsed_seconds || 0}
              onEnded={handleEnded}
              onError={handlePlayerError}
              onPlay={handlePlayerPlay}
              onPause={handlePlayerPause}
              onSeek={handlePlayerSeek}
            />
          </div>

          <Card padding="p-6 sm:p-8" className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="min-w-0 space-y-1">
              <span className="inline-flex items-center px-3 py-0.5 rounded-[var(--radius-tags)] text-[12px] font-medium bg-[var(--color-mint-wash)] text-[var(--text-ink)]">
                {status}
              </span>
              <h1 className="pm-subheading pm-line-clamp-2 pt-1">
                {track ? track.title : 'Tidak ada lagu aktif'}
              </h1>
              <p className="text-[14px] text-[var(--text-graphite)] truncate">
                {track
                  ? `${track.channel} · ${playerState?.requested_by || ''}`
                  : 'Tekan Play untuk memulai pemutaran'}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 flex-shrink-0">
              {status === 'PAUSED' ? (
                <Button
                  onClick={() => handleControl('resume')}
                  disabled={!!busyAction}
                  variant="primary"
                >
                  {busyAction === 'resume' ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <RotateCw className="w-4 h-4" />
                  )}
                  Resume
                </Button>
              ) : (
                <Button
                  onClick={() => handleControl('play')}
                  disabled={!!busyAction || status === 'PLAYING'}
                  variant="primary"
                >
                  {busyAction === 'play' ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Play className="w-4 h-4" />
                  )}
                  Play
                </Button>
              )}

              <Button
                variant="secondary"
                onClick={() => handleControl('pause')}
                disabled={!!busyAction || status !== 'PLAYING'}
              >
                <Pause className="w-4 h-4" />
                Pause
              </Button>

              <Button
                variant="secondary"
                onClick={() => handleControl('skip')}
                disabled={!!busyAction || status === 'IDLE'}
              >
                <SkipForward className="w-4 h-4" />
                Skip
              </Button>
            </div>
          </Card>

          {statusMessage && (
            <div className="px-5 py-3.5 rounded-[var(--radius-cards-sm)] bg-[var(--color-solar-wash)] text-[var(--text-ink)] text-[14px]">
              {statusMessage}
            </div>
          )}

          {errorLog.length > 0 && (
            <Card className="bg-[var(--status-danger-bg)] space-y-1.5">
              <div className="text-[var(--status-danger)] text-[12px] font-medium uppercase tracking-wider">
                Auto-Skip Error Log
              </div>
              {errorLog.map((e, i) => (
                <p key={i} className="text-[13px] text-[var(--text-ink)]">
                  [{e.time}] ({e.video_id || 'unknown'}): {e.msg}
                </p>
              ))}
            </Card>
          )}
        </div>

        <div className="lg:col-span-5">
          <QueueList
            queue={queue}
            loading={queueLoading}
            error={queueError}
            onRetry={refreshPublicState}
          />
        </div>
      </div>
    </Layout>
  )
}
