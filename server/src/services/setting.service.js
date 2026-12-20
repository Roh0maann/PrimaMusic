const Setting = require('../models/Setting');
const { getWitaScheduleInfo } = require('../utils/witaTime');

const DAY_ALIASES = {
  '0': 'SUN',
  SUNDAY: 'SUN',
  SUN: 'SUN',
  '1': 'MON',
  MONDAY: 'MON',
  MON: 'MON',
  '2': 'TUE',
  TUESDAY: 'TUE',
  TUE: 'TUE',
  '3': 'WED',
  WEDNESDAY: 'WED',
  WED: 'WED',
  '4': 'THU',
  THURSDAY: 'THU',
  THU: 'THU',
  '5': 'FRI',
  FRIDAY: 'FRI',
  FRI: 'FRI',
  '6': 'SAT',
  SATURDAY: 'SAT',
  SAT: 'SAT',
};

/**
 * Retrieve the singleton Setting document, creating defaults if none exists.
 */
async function getActiveSettings() {
  let settings = await Setting.findOne();
  if (!settings) {
    settings = await Setting.create({});
  }
  return settings;
}

/**
 * Check whether song requests are currently open based on status and WITA schedule.
 */
function isRequestWindowOpen(settings, now = new Date()) {
  if (settings.request_status === 'CLOSED') {
    return {
      open: false,
      message: 'Request lagu sedang ditutup oleh Admin.',
    };
  }

  if (settings.request_status === 'SCHEDULED') {
    const { dayCode, time } = getWitaScheduleInfo(now);
    const slots = Array.isArray(settings.schedule) ? settings.schedule : [];
    const matched = slots.some((slot) => {
      const normalizedDay = DAY_ALIASES[String(slot.day || '').trim().toUpperCase()];
      if (normalizedDay !== dayCode) return false;
      return time >= slot.start_time && time <= slot.end_time;
    });

    if (!matched) {
      return {
        open: false,
        message: 'Request lagu sedang ditutup (di luar jadwal operasional).',
      };
    }
  }

  return { open: true, message: null };
}

module.exports = {
  getActiveSettings,
  isRequestWindowOpen,
};
