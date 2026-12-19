import {
  DAYS_IN_WEEK,
  MILLISECONDS_PER_DAY,
  MILLISECONDS_PER_HOUR,
  TODAY_LABEL,
  WEEKDAY_NAMES,
  WEEKDAY_PREFIX,
  YESTERDAY_LABEL,
} from '../consts/api-shape.consts';
import { DateRange } from '../types/chat.types';
import { timeZoneState } from './time-zone.util';

/* Days and `HH:MM` stamps are kept in the base time zone; `TIME_ZONE` shifts them to the chosen one when shown. */

const toBaseZone = (timestamp: number): Date => new Date(timestamp + timeZoneState.base * MILLISECONDS_PER_HOUR);

/** The local day, `YYYY-MM-DD`. */
export const localIso = (timestamp: number): string => toBaseZone(timestamp).toISOString().slice(0, 10);

/** The local clock time, `HH:MM`. */
export const localTime = (timestamp: number): string => toBaseZone(timestamp).toISOString().slice(11, 16);

/**
 * `היום`, `אתמול`, the weekday within the last week, else the date: `dd.mm.yyyy`, or `dd.mm` when `isShort` (which
 * also drops the `יום` before weekdays).
 */
export function relativeDay(iso: string, todayIso: string, isShort = false): string {
  const daysAgo = Math.round((Date.parse(todayIso) - Date.parse(iso)) / MILLISECONDS_PER_DAY);
  if (daysAgo === 0) {
    return TODAY_LABEL;
  }
  if (daysAgo === 1) {
    return YESTERDAY_LABEL;
  }
  if (daysAgo > 1 && daysAgo < DAYS_IN_WEEK) {
    const weekday = WEEKDAY_NAMES[new Date(iso).getUTCDay()];
    return isShort ? weekday : WEEKDAY_PREFIX + weekday;
  }
  const [year, month, day] = iso.split('-');
  return isShort ? `${day}.${month}` : `${day}.${month}.${year}`;
}

/** The chat list's time column: the clock time today, else the short relative day. */
export function chatTimeLabel(timestamp: number): string {
  const iso = localIso(timestamp);
  const todayIso = localIso(Date.now());
  return iso === todayIso ? localTime(timestamp) : relativeDay(iso, todayIso, true);
}

/** A message sent now falls in the range. */
export function includesToday({ from, to }: DateRange): boolean {
  const todayIso = localIso(Date.now());
  return (!from || from <= todayIso) && (!to || to >= todayIso);
}

/** A range of local days as API parameters: from the start of `from` to the end of `to`. */
export function windowParams(range: DateRange): Record<string, string> {
  const dayStart = (iso: string): number => Date.parse(iso) - timeZoneState.base * MILLISECONDS_PER_HOUR;
  return {
    ...(range.from ? { fromDatetime: new Date(dayStart(range.from)).toISOString() } : {}),
    ...(range.to ? { toDatetime: new Date(dayStart(range.to) + MILLISECONDS_PER_DAY - 1).toISOString() } : {}),
  };
}
