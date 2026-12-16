import { Zone } from '../types/corpus.types';

/** Time zones the user can show times in (a client-side visual shift only; the server does not send them). */
export const TIME_ZONES: Zone[] = [
  { id: 'il', label: 'ישראל · תל אביב', city: 'Asia/Jerusalem', utcOffset: 3 },
  { id: 'us', label: 'ארה״ב · ניו יורק', city: 'America/New_York', utcOffset: -4 },
  { id: 'uk', label: 'בריטניה · לונדון', city: 'Europe/London', utcOffset: 1 },
  { id: 'de', label: 'גרמניה · ברלין', city: 'Europe/Berlin', utcOffset: 2 },
  { id: 'ae', label: 'איחוד האמירויות · דובאי', city: 'Asia/Dubai', utcOffset: 4 },
];
