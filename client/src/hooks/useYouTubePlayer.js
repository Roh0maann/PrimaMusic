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

export function useYouTubePlayer({ videoId, status, onEnded, onError }) {
  const containerRef = useRef(null)
  const playerRef = useRef(null)
  const currentVideoRef = useRef(null)
  const latestPropsRef = useRef({ videoId, status, onEnded, onError })

  const [started, setStarted] = useState(false)
  const [apiReady, setApiReady] = useState(false)

  useEffect(() => {
    latestPropsRef.current = { videoId, status, onEnded, onError }
  }, [videoId, status, onEnded, onError])

  const startPlayer = useCallback(() => {
    setStarted(true)
  }, [])

  useEffect(() => {
    if (!started) return
    let cancelled = false

    loadYouTubeIframeApi().then((YT) => {
      if (cancelled || !containerRef.current) return
      const initial = latestPropsRef.current

      playerRef.current = new YT.Player(containerRef.current, {
        height: '100%',
        width: '100%',
        videoId: initial.videoId || '',
        playerVars: {
          autoplay: initial.status === 'PLAYING' ? 1 : 0,
          controls: 1,
          modestbranding: 1,
          rel: 0,
          mute: 0,
          origin: window.location.origin,
        },
        events: {
          onReady: (event) => {
            setApiReady(true)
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
              event.target.playVideo()
            }
          },
          onStateChange: (event) => {
            if (event.data === window.YT.PlayerState.ENDED) {
              latestPropsRef.current.onEnded?.()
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
      if (typeof player.stopVideo === 'function') {
        player.stopVideo()
      }
      return
    }

    if (currentVideoRef.current !== videoId) {
      currentVideoRef.current = videoId
      if (status === 'PLAYING' && typeof player.loadVideoById === 'function') {
        player.loadVideoById(videoId)
      } else if (typeof player.cueVideoById === 'function') {
        player.cueVideoById(videoId)
      }
      return
    }

    if (status === 'PLAYING' && typeof player.playVideo === 'function') {
      player.playVideo()
    } else if (status === 'PAUSED' && typeof player.pauseVideo === 'function') {
      player.pauseVideo()
    }
  }, [videoId, status, started, apiReady])

  return { containerRef, started, startPlayer }
}
