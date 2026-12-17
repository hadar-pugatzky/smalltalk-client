import { TIME_ZONES } from '../consts/time-zones.consts';
import { TimeZoneSetting } from '../types/chat.types';

/* ---------- timezone: a client-side visual shift of the stored HH:MM stamps ---------- */
export const timeZoneState = { base: 3, offset: 3 };
export function TIME_ZONE(time: any): any {
  if (typeof time !== 'string') {
    return time;
  }
  const match = /^(\d{1,2}):(\d{2})$/.exec(time.trim());
  if (!match) {
    return time;
  }
  const delta = timeZoneState.offset - timeZoneState.base;
  if (!delta) {
    return time;
  }
  const baseHour = (+match[1] + Math.floor(delta) + 24) % 24;
  const rawMinutes = +match[2] + Math.round((delta % 1) * 60);
  /* minutes past the hour roll the hour forward or back */
  const carry = rawMinutes >= 60 ? 1 : rawMinutes < 0 ? -1 : 0;
  const minutes = rawMinutes - carry * 60;
  const hours = carry === 1 ? (baseHour + 1) % 24 : carry === -1 ? (baseHour + 23) % 24 : baseHour;
  return String(hours).padStart(2, '0') + ':' + String(minutes).padStart(2, '0');
}
export function timeZoneLabel(timeZone: TimeZoneSetting): string {
  if (timeZone.mode === 'utc') {
    return 'UTC' + (timeZone.offset >= 0 ? '+' : '−') + Math.abs(timeZone.offset);
  }
  const zone = TIME_ZONES.find((candidate) => candidate.id === timeZone.zone) || TIME_ZONES[0];
  return zone.label;
}
