import { useEffect, useRef, useState } from 'react'
import { PlayCircle } from 'lucide-react'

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

export default function YouTubePlayerEmbed({ videoId, status, onEnded, onError }) {
  const containerRef = useRef(null)
  const playerRef = useRef(null)
  const currentVideoRef = useRef(null)
  const latestPropsRef = useRef({ videoId, status, onEnded, onError })
  const [started, setStarted] = useState(false)
  const [apiReady, setApiReady] = useState(false)

  useEffect(() => {
    latestPropsRef.current = { videoId, status, onEnded, onError }
  }, [videoId, status, onEnded, onError])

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
          origin: window.location.origin,
        },
        events: {
          onReady: (event) => {
            setApiReady(true)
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
            // YouTube error codes: 2 (invalid param), 5 (HTML5), 100 (not found/private), 101/150 (embed disabled)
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

  return (
    <div className="relative w-full aspect-video rounded-2xl overflow-hidden bg-black/80 border border-white/10">
      <div ref={containerRef} className="w-full h-full" />

      {!started && (
        <div className="absolute inset-0 bg-gray-950/90 backdrop-blur-sm flex flex-col items-center justify-center p-6 text-center">
          <p className="text-sm text-gray-300 max-w-md mb-4">
            Kebijakan autoplay browser memerlukan interaksi klik awal oleh Admin sebelum speaker kampus memutar audio YouTube.
          </p>
          <button
            id="start-campus-player"
            onClick={() => setStarted(true)}
            className="flex items-center gap-2.5 px-6 py-3 rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 hover:from-violet-500 hover:to-fuchsia-500 text-white font-semibold shadow-lg shadow-violet-500/30 transition-all hover:scale-105"
          >
            <PlayCircle className="w-5 h-5" />
            Start Player
          </button>
        </div>
      )}
    </div>
  )
}
