const mongoose = require('mongoose');

const scheduleSlotSchema = new mongoose.Schema(
  {
    day: {
      type: String,
      required: true,
      enum: ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', '0', '1', '2', '3', '4', '5', '6'],
    },
    start_time: {
      type: String,
      required: true,
      match: [/^([01]\d|2[0-3]):[0-5]\d$/, 'start_time must be in HH:mm format'],
    },
    end_time: {
      type: String,
      required: true,
      match: [/^([01]\d|2[0-3]):[0-5]\d$/, 'end_time must be in HH:mm format'],
    },
  },
  { _id: false }
);

const settingSchema = new mongoose.Schema(
  {
    guest_request_limit: { type: Number, default: 2, min: 0 },
    student_request_limit: { type: Number, default: 10, min: 0 },
    guest_cooldown_minutes: { type: Number, default: 10, min: 0 },
    student_cooldown_minutes: { type: Number, default: 2, min: 0 },
    recently_played_minutes: { type: Number, default: 120, min: 0 },
    max_track_duration_seconds: { type: Number, default: 420, min: 1 },
    max_queue_length: { type: Number, default: 50, min: 1 },
    moderation_mode: {
      type: String,
      enum: ['STRICT', 'HYBRID', 'AUTO'],
      default: 'HYBRID',
    },
    age_restricted_policy: {
      type: String,
      enum: ['AUTO_REJECT', 'MANUAL_REVIEW'],
      default: 'MANUAL_REVIEW',
    },
    request_status: {
      type: String,
      enum: ['OPEN', 'CLOSED', 'SCHEDULED'],
      default: 'OPEN',
    },
    schedule: { type: [scheduleSlotSchema], default: [] },
  },
  {
    collection: 'settings',
  }
);

module.exports = mongoose.model('Setting', settingSchema);
