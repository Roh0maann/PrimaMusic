import { useState, useEffect, useCallback } from 'react'
import { Trash2 } from 'lucide-react'
import api from '../../lib/api'
import AdminLayout from './AdminLayout'
import Card from '../../components/Card'
import Button from '../../components/Button'
import EmptyState from '../../components/EmptyState'

const DAYS = ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN']

export default function Settings() {
  const [settings, setSettings] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [feedback, setFeedback] = useState('')

  const fetchSettings = useCallback(async () => {
    setError('')
    try {
      const { data } = await api.get('/admin/settings')
      setSettings(data?.data || null)
    } catch (err) {
      setError(err.response?.data?.message || 'Gagal memuat pengaturan.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchSettings()
  }, [fetchSettings])

  const handleSave = async (e) => {
    e.preventDefault()
    setFeedback('')
    setError('')
    try {
      const { data } = await api.patch('/admin/settings', {
        guest_request_limit: Number(settings.guest_request_limit),
        student_request_limit: Number(settings.student_request_limit),
        guest_cooldown_minutes: Number(settings.guest_cooldown_minutes),
        student_cooldown_minutes: Number(settings.student_cooldown_minutes),
        recently_played_minutes: Number(settings.recently_played_minutes),
        max_track_duration_seconds: Number(settings.max_track_duration_seconds),
        max_queue_length: Number(settings.max_queue_length),
        moderation_mode: settings.moderation_mode,
        age_restricted_policy: settings.age_restricted_policy,
        request_status: settings.request_status,
        schedule: settings.schedule || [],
      })
      setSettings(data.data)
      setFeedback('Pengaturan sistem berhasil disimpan.')
    } catch (err) {
      setError(err.response?.data?.message || 'Gagal menyimpan pengaturan.')
    }
  }

  const addSlot = () => {
    setSettings((s) => ({
      ...s,
      schedule: [...(s.schedule || []), { day: 'MON', start_time: '08:00', end_time: '17:00' }],
    }))
  }

  const fieldCls =
    'w-full bg-[var(--bg-canvas)] border border-[var(--border-hairline)] focus:border-[var(--color-iris-blue)] rounded-[var(--radius-inputs)] px-4 py-2.5 text-[14px] text-[var(--text-ink)] focus:outline-none transition-colors'

  return (
    <AdminLayout>
      <div className="space-y-6">
        <h1 className="pm-heading">Pengaturan Kuota, Moderasi, & Jadwal</h1>

        <Card padding="p-6 sm:p-10">
          {loading ? (
            <EmptyState variant="loading" title="Memuat pengaturan..." />
          ) : error && !settings ? (
            <EmptyState variant="error" title="Gagal memuat" description={error} onRetry={fetchSettings} />
          ) : settings ? (
            <form onSubmit={handleSave} className="space-y-6">
              {feedback && (
                <div className="px-5 py-3.5 rounded-[var(--radius-cards-sm)] bg-[var(--color-mint-wash)] text-[var(--text-ink)] text-[14px]">
                  {feedback}
                </div>
              )}
              {error && (
                <div className="px-5 py-3.5 rounded-[var(--radius-cards-sm)] bg-[var(--status-danger-bg)] text-[var(--status-danger)] text-[14px]">
                  {error}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {[
                  ['guest_request_limit', 'Kuota Harian Guest'],
                  ['student_request_limit', 'Kuota Harian Mahasiswa'],
                  ['guest_cooldown_minutes', 'Cooldown Guest (menit)'],
                  ['student_cooldown_minutes', 'Cooldown Mahasiswa (menit)'],
                  ['recently_played_minutes', 'Recently Played (menit)'],
                  ['max_track_duration_seconds', 'Durasi Maksimal (detik)'],
                  ['max_queue_length', 'Panjang Antrean Maksimal'],
                ].map(([key, label]) => (
                  <div key={key}>
                    <label className="text-[13px] font-medium text-[var(--text-graphite)] block mb-1.5">
                      {label}
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={settings[key] ?? 0}
                      onChange={(e) => setSettings({ ...settings, [key]: e.target.value })}
                      className={fieldCls}
                    />
                  </div>
                ))}

                <div>
                  <label className="text-[13px] font-medium text-[var(--text-graphite)] block mb-1.5">
                    Moderation Mode
                  </label>
                  <select
                    value={settings.moderation_mode}
                    onChange={(e) => setSettings({ ...settings, moderation_mode: e.target.value })}
                    className={fieldCls}
                  >
                    <option value="HYBRID">HYBRID</option>
                    <option value="STRICT">STRICT</option>
                    <option value="AUTO">AUTO</option>
                  </select>
                </div>

                <div>
                  <label className="text-[13px] font-medium text-[var(--text-graphite)] block mb-1.5">
                    Age-Restricted (18+) Policy
                  </label>
                  <select
                    value={settings.age_restricted_policy}
                    onChange={(e) =>
                      setSettings({ ...settings, age_restricted_policy: e.target.value })
                    }
                    className={fieldCls}
                  >
                    <option value="MANUAL_REVIEW">MANUAL_REVIEW</option>
                    <option value="AUTO_REJECT">AUTO_REJECT</option>
                  </select>
                </div>

                <div>
                  <label className="text-[13px] font-medium text-[var(--text-graphite)] block mb-1.5">
                    Status Request
                  </label>
                  <select
                    value={settings.request_status}
                    onChange={(e) => setSettings({ ...settings, request_status: e.target.value })}
                    className={fieldCls}
                  >
                    <option value="OPEN">OPEN</option>
                    <option value="CLOSED">CLOSED</option>
                    <option value="SCHEDULED">SCHEDULED</option>
                  </select>
                </div>
              </div>

              <div className="space-y-3 pt-4 border-t border-[var(--border-hairline)]">
                <div className="flex items-center justify-between">
                  <h2 className="text-[15px] font-medium text-[var(--text-ink)]">
                    Jadwal Operasional (WITA)
                  </h2>
                  <Button variant="secondary" size="sm" onClick={addSlot}>
                    Tambah Slot
                  </Button>
                </div>

                {(settings.schedule || []).map((slot, i) => (
                  <div key={i} className="flex flex-wrap items-center gap-2">
                    <select
                      value={slot.day}
                      onChange={(e) => {
                        const next = [...settings.schedule]
                        next[i] = { ...next[i], day: e.target.value }
                        setSettings({ ...settings, schedule: next })
                      }}
                      className="bg-[var(--bg-canvas)] border border-[var(--border-hairline)] rounded-[var(--radius-inputs)] px-3.5 py-2 text-[13px] text-[var(--text-ink)] focus:outline-none"
                    >
                      {DAYS.map((d) => (
                        <option key={d} value={d}>
                          {d}
                        </option>
                      ))}
                    </select>
                    <input
                      type="time"
                      value={slot.start_time}
                      onChange={(e) => {
                        const next = [...settings.schedule]
                        next[i] = { ...next[i], start_time: e.target.value }
                        setSettings({ ...settings, schedule: next })
                      }}
                      className="bg-[var(--bg-canvas)] border border-[var(--border-hairline)] rounded-[var(--radius-inputs)] px-3.5 py-2 text-[13px] text-[var(--text-ink)] focus:outline-none"
                    />
                    <span className="text-[13px] text-[var(--text-graphite)]">s/d</span>
                    <input
                      type="time"
                      value={slot.end_time}
                      onChange={(e) => {
                        const next = [...settings.schedule]
                        next[i] = { ...next[i], end_time: e.target.value }
                        setSettings({ ...settings, schedule: next })
                      }}
                      className="bg-[var(--bg-canvas)] border border-[var(--border-hairline)] rounded-[var(--radius-inputs)] px-3.5 py-2 text-[13px] text-[var(--text-ink)] focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const next = settings.schedule.filter((_, idx) => idx !== i)
                        setSettings({ ...settings, schedule: next })
                      }}
                      className="w-8 h-8 flex items-center justify-center rounded-[var(--radius-pill)] hover:bg-[var(--status-danger-bg)] text-[var(--status-danger)] cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>

              <Button type="submit">Simpan Pengaturan</Button>
            </form>
          ) : null}
        </Card>
      </div>
    </AdminLayout>
  )
}
