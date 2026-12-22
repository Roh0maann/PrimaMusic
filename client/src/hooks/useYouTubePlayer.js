import { useEffect, useRef, useState, useCallback } from 'react'

let ytApiLoadPromise = null

function loadYouTubeIframeApi() {
  if (window.YT && window.YT.Player) {
    return Promise.resolve(window.YT)
  }
  if (ytApiLoadPromise) return ytApiLoadPromise

  ytApiLoadPromise = new Promise((resolve) => {
    const prevCallback = window.onYouTubeIframeAPIReady
    window.onYouTubeIframeAPIReady = () => {
      if (typeof prevCallback === 'function') prevCallback()
      resolve(window.YT)
    }

    const existingScript = document.querySelector('script[src="https://www.youtube.com/iframe_api"]')
    if (!existingScript) {
      const tag = document.createElement('script')
      tag.src = 'https://www.youtube.com/iframe_api'
      document.head.appendChild(tag)
    }
  })

  return ytApiLoadPromise
}

export function useYouTubePlayer({
  videoId,
  status,
  elapsedSeconds = 0,
  onEnded,
  onError,
  onPlay,
  onPause,
  onSeek,
}) {
  const containerRef = useRef(null)
  const playerRef = useRef(null)
  const currentVideoRef = useRef(null)
  const lastPlayerTimeRef = useRef(null)
  const lastCheckedAtRef = useRef(0)
  const ignoreSeekUntilRef = useRef(0)
  const endedFiredForRef = useRef(null)
  const latestPropsRef = useRef({
    videoId,
    status,
    elapsedSeconds,
    onEnded,
    onError,
    onPlay,
    onPause,
    onSeek,
  })

  const [started, setStarted] = useState(false)
  const [apiReady, setApiReady] = useState(false)

  useEffect(() => {
    latestPropsRef.current = {
      videoId,
      status,
      elapsedSeconds,
      onEnded,
      onError,
      onPlay,
      onPause,
      onSeek,
    }
  }, [videoId, status, elapsedSeconds, onEnded, onError, onPlay, onPause, onSeek])

  const startPlayer = useCallback(() => {
    setStarted(true)
  }, [])

  useEffect(() => {
    const handleActivate = () => setStarted(true)
    window.addEventListener('primamusic:activate-player', handleActivate)
    return () => window.removeEventListener('primamusic:activate-player', handleActivate)
  }, [])

  useEffect(() => {
    if (!started) return
    let cancelled = false

    loadYouTubeIframeApi().then((YT) => {
      if (cancelled || !containerRef.current) return
      const initial = latestPropsRef.current
      const startSeconds = Math.max(0, Math.floor(initial.elapsedSeconds || 0))

      playerRef.current = new YT.Player(containerRef.current, {
        height: '100%',
        width: '100%',
        videoId: initial.videoId || '',
        playerVars: {
          autoplay: initial.status === 'PLAYING' ? 1 : 0,
          start: startSeconds,
          controls: 1,
          modestbranding: 1,
          rel: 0,
          mute: 0,
          origin: window.location.origin,
        },
        events: {
          onReady: (event) => {
            setApiReady(true)
            ignoreSeekUntilRef.current = Date.now() + 2000
            lastPlayerTimeRef.current = startSeconds
            lastCheckedAtRef.current = Date.now()

            // PRD Section 16: ensure audio is unmuted and volume at 100 after Start Player click
            try {
              if (typeof event.target.unMute === 'function') event.target.unMute()
              if (typeof event.target.setVolume === 'function') event.target.setVolume(100)
            } catch {
              // Ignore if player methods are unavailable
            }

            const snap = latestPropsRef.current
            currentVideoRef.current = snap.videoId || null
            if (snap.videoId && snap.status === 'PLAYING') {
              if (startSeconds > 0 && typeof event.target.seekTo === 'function') {
                event.target.seekTo(startSeconds, true)
              }
              event.target.playVideo()
            } else if (snap.videoId && snap.status === 'PAUSED') {
              if (startSeconds > 0 && typeof event.target.seekTo === 'function') {
                event.target.seekTo(startSeconds, true)
              }
              event.target.pauseVideo()
            }
          },
          onStateChange: (event) => {
            const YTState = window.YT?.PlayerState
            if (!YTState) return

            if (event.data === YTState.ENDED) {
              const activeId = latestPropsRef.current.videoId
              if (activeId && endedFiredForRef.current !== activeId) {
                endedFiredForRef.current = activeId
                latestPropsRef.current.onEnded?.()
              }
              return
            }

            const appStatus = latestPropsRef.current.status
            if (event.data === YTState.PLAYING && appStatus === 'PAUSED') {
              latestPropsRef.current.onPlay?.()
            } else if (event.data === YTState.PAUSED && appStatus === 'PLAYING') {
              latestPropsRef.current.onPause?.()
            }
          },
          onError: (event) => {
            latestPropsRef.current.onError?.(event.data)
          },
        },
      })
    })

    return () => {
      cancelled = true
      if (playerRef.current && typeof playerRef.current.destroy === 'function') {
        playerRef.current.destroy()
        playerRef.current = null
      }
      setApiReady(false)
    }
  }, [started])

  useEffect(() => {
    const player = playerRef.current
    if (!started || !apiReady || !player) return

    try {
      if (typeof player.unMute === 'function') player.unMute()
      if (typeof player.setVolume === 'function') player.setVolume(100)
    } catch {
      // Ignore
    }

    if (!videoId || status === 'IDLE') {
      currentVideoRef.current = null
      endedFiredForRef.current = null
      lastPlayerTimeRef.current = null
      if (typeof player.stopVideo === 'function') {
        player.stopVideo()
      }
      return
    }

    if (currentVideoRef.current !== videoId) {
      currentVideoRef.current = videoId
      endedFiredForRef.current = null
      const startSeconds = Math.max(0, Math.floor(latestPropsRef.current.elapsedSeconds || 0))
      ignoreSeekUntilRef.current = Date.now() + 2000
      lastPlayerTimeRef.current = startSeconds
      lastCheckedAtRef.current = Date.now()

      if (status === 'PLAYING' && typeof player.loadVideoById === 'function') {
        player.loadVideoById({ videoId, startSeconds })
      } else if (typeof player.cueVideoById === 'function') {
        player.cueVideoById({ videoId, startSeconds })
      }
      return
    }

    if (status === 'PLAYING' && typeof player.playVideo === 'function') {
      player.playVideo()
    } else if (status === 'PAUSED' && typeof player.pauseVideo === 'function') {
      player.pauseVideo()
    }
  }, [videoId, status, started, apiReady])

  // Poll YouTube player currentTime to detect manual seeking/rewinding on the iframe timeline
  useEffect(() => {
    if (!started || !apiReady) return

    const timer = setInterval(() => {
      const player = playerRef.current
      const YTState = window.YT?.PlayerState
      if (!player || !YTState || typeof player.getCurrentTime !== 'function') return
      if (!latestPropsRef.current.videoId || latestPropsRef.current.status === 'IDLE') return

      const ytState = typeof player.getPlayerState === 'function' ? player.getPlayerState() : null
      if (ytState === YTState.ENDED) {
        const activeId = latestPropsRef.current.videoId
        if (activeId && endedFiredForRef.current !== activeId) {
          endedFiredForRef.current = activeId
          latestPropsRef.current.onEnded?.()
        }
        return
      }

      const currentTime = player.getCurrentTime()
      if (typeof currentTime !== 'number' || Number.isNaN(currentTime)) return

      const now = Date.now()
      if (lastPlayerTimeRef.current === null || now < ignoreSeekUntilRef.current) {
        lastPlayerTimeRef.current = currentTime
        lastCheckedAtRef.current = now
        return
      }

      const dt = (now - lastCheckedAtRef.current) / 1000
      const expectedTime =
        ytState === YTState.PLAYING ? lastPlayerTimeRef.current + dt : lastPlayerTimeRef.current
      const drift = Math.abs(currentTime - expectedTime)

      lastPlayerTimeRef.current = currentTime
      lastCheckedAtRef.current = now

      if (drift > 2.2) {
        ignoreSeekUntilRef.current = now + 1000
        latestPropsRef.current.onSeek?.(Math.max(0, Math.floor(currentTime)))
      }
    }, 500)

    return () => clearInterval(timer)
  }, [started, apiReady])

  return { containerRef, started, startPlayer }
}
