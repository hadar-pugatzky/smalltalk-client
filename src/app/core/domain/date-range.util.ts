import { DateRange } from '@core/types/chat.types';

/** `2026-09-20` → `20.09.26` */
function shortDate(isoDate: string | null): string {
  const [year, month, day] = (isoDate || '').split('-');
  return `${day}.${month}.${(year || '').slice(2)}`;
}

/** Left-to-right isolate: keeps `from – to` in date order inside Hebrew (RTL) text. */
const LTR_ISOLATE_START = '\u2066';
const ISOLATE_END = '\u2069';

/** The date range as the top bar shows it: `20.09.26 – 18.12.26`, earliest date on the left. */
export function dateRangeLabel(dateRange: DateRange): string {
  return `${LTR_ISOLATE_START}${shortDate(dateRange.from)} – ${shortDate(dateRange.to)}${ISOLATE_END}`;
}
