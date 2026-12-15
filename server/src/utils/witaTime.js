/**
 * Utilities for WITA (Central Indonesia Time / Asia/Makassar, UTC+8).
 * Quota daily resets at 00:00 WITA.
 */

const WITA_OFFSET_MS = 8 * 60 * 60 * 1000;
const DAY_CODES = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];

function toWitaShiftedDate(date = new Date()) {
  return new Date(date.getTime() + WITA_OFFSET_MS);
}

function getWitaDateString(date = new Date()) {
  const shifted = toWitaShiftedDate(date);
  const year = shifted.getUTCFullYear();
  const month = String(shifted.getUTCMonth() + 1).padStart(2, '0');
  const day = String(shifted.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function getStartOfWitaDay(date = new Date()) {
  const shifted = toWitaShiftedDate(date);
  const midnightWitaAsUtc = Date.UTC(
    shifted.getUTCFullYear(),
    shifted.getUTCMonth(),
    shifted.getUTCDate(),
    0,
    0,
    0,
    0
  );
  return new Date(midnightWitaAsUtc - WITA_OFFSET_MS);
}

function getWitaScheduleInfo(date = new Date()) {
  const shifted = toWitaShiftedDate(date);
  const dayIndex = shifted.getUTCDay();
  const hh = String(shifted.getUTCHours()).padStart(2, '0');
  const mm = String(shifted.getUTCMinutes()).padStart(2, '0');
  return {
    dayCode: DAY_CODES[dayIndex],
    dayIndex: String(dayIndex),
    time: `${hh}:${mm}`,
  };
}

module.exports = {
  WITA_OFFSET_MS,
  DAY_CODES,
  getWitaDateString,
  getStartOfWitaDay,
  getWitaScheduleInfo,
};
