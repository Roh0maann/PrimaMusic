import { useState, useCallback } from 'react'
import { Play, Pause, SkipForward, RotateCw, Minimize2, Maximize2 } from 'lucide-react'
import api from '../lib/api'
import { useSocket } from '../hooks/useSocket'
import PlayerEmbed from './Player'
import Button from './Button'

export default function AdminMiniPlayer() {
  const { playerState, refreshPublicState } = useSocket()
  const [minimized, setMinimized] = useState(false)
  const [busyAction, setBusyAction] = useState(null)

  const track = playerState?.track || null
  const status = playerState?.status || 'IDLE'

  const handleControl = async (endpoint) => {
    if (endpoint === 'play' || endpoint === 'resume') {
      window.dispatchEvent(new Event('primamusic:activate-player'))
    }
    setBusyAction(endpoint)
    try {
      await api.post(`/player/${endpoint}`)
      await refreshPublicState()
    } catch {
      // Ignore transient control errors
    } finally {
      setBusyAction(null)
    }
  }

  const handleEnded = useCallback(async () => {
    try {
      await api.post('/player/ended')
      await refreshPublicState()
    } catch (err) {
      console.error('[AdminMiniPlayer] Failed to report ended:', err)
    }
  }, [refreshPublicState])

  const handlePlayerError = useCallback(
    async (code) => {
      try {
        await api.post('/player/error', {
          code,
          message: `YouTube player error (kode ${code})`,
          video_id: track?.video_id,
        })
        await refreshPublicState()
      } catch (err) {
        console.error('[AdminMiniPlayer] Failed to report error:', err)
      }
    },
    [track, refreshPublicState]
  )

  const handlePlayerPlay = useCallback(async () => {
    try {
      await api.post('/player/resume')
      await refreshPublicState()
    } catch {
      // Ignore if already synced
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
        console.error('[AdminMiniPlayer] Failed to report seek:', err)
      }
    },
    [refreshPublicState]
  )

  return (
    <div
      className={`fixed bottom-4 right-4 z-50 rounded-[24px] bg-[var(--bg-card)] border border-[var(--border-hairline)] shadow-[var(--shadow-lg)] overflow-hidden transition-all ${
        minimized ? 'w-56' : 'w-72 sm:w-80'
      }`}
    >
      <div className="flex items-center justify-between gap-2 px-4 py-2.5 border-b border-[var(--border-hairline)] bg-[var(--bg-subtle)]">
        <div className="flex items-center gap-2 min-w-0">
          <span
            className={`w-2 h-2 rounded-full flex-shrink-0 ${
              status === 'PLAYING' ? 'bg-[var(--color-iris-blue)] animate-pulse' : 'bg-[var(--text-fog)]'
            }`}
          />
          <span className="text-[13px] font-medium text-[var(--text-ink)] truncate">
            {track ? track.title : 'Admin Player'}
          </span>
        </div>
        <button
          type="button"
          onClick={() => setMinimized((v) => !v)}
          className="p-1 rounded-[var(--radius-pill)] hover:bg-[var(--bg-hover)] text-[var(--text-graphite)] hover:text-[var(--text-ink)] cursor-pointer"
          title={minimized ? 'Perbesar' : 'Perkecil'}
        >
          {minimized ? <Maximize2 className="w-3.5 h-3.5" /> : <Minimize2 className="w-3.5 h-3.5" />}
        </button>
      </div>

      {/* Keep iframe visible at all times so browser does not suspend YouTube playback */}
      <div className="p-3 space-y-3">
        <PlayerEmbed
          videoId={track?.video_id}
          status={status}
          elapsedSeconds={playerState?.elapsed_seconds || 0}
          onEnded={handleEnded}
          onError={handlePlayerError}
          onPlay={handlePlayerPlay}
          onPause={handlePlayerPause}
          onSeek={handlePlayerSeek}
          compact
        />

        {!minimized && (
          <div className="flex items-center justify-between gap-1.5">
            <span className="px-2.5 py-0.5 rounded-[var(--radius-tags)] text-[11px] font-medium bg-[var(--color-powder-blue)] text-[var(--text-ink)]">
              {status}
            </span>

            <div className="flex items-center gap-1">
              {status === 'PAUSED' ? (
                <Button
                  size="sm"
                  onClick={() => handleControl('resume')}
                  disabled={!!busyAction}
                  aria-label="Resume"
                >
                  <RotateCw className="w-3.5 h-3.5" />
                </Button>
              ) : (
                <Button
                  size="sm"
                  onClick={() => handleControl('play')}
                  disabled={!!busyAction || status === 'PLAYING'}
                  aria-label="Play"
                >
                  <Play className="w-3.5 h-3.5" />
                </Button>
              )}
              <Button
                variant="secondary"
                size="sm"
                onClick={() => handleControl('pause')}
                disabled={!!busyAction || status !== 'PLAYING'}
                aria-label="Pause"
              >
                <Pause className="w-3.5 h-3.5" />
              </Button>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => handleControl('skip')}
                disabled={!!busyAction || status === 'IDLE'}
                aria-label="Skip"
              >
                <SkipForward className="w-3.5 h-3.5" />
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
