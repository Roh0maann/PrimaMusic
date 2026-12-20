/**
 * Format duration in seconds into `m:ss` display string.
 */
export function formatDurationSeconds(sec) {
  const totalSec = Math.max(0, Math.floor(sec || 0))
  const m = Math.floor(totalSec / 60)
  const s = totalSec % 60
  return `${m}:${s.toString().padStart(2, '0')}`
}
