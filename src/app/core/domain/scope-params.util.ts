import { HttpParams } from '@angular/common/http';
import { DateRange } from '../types/chat.types';
import { appList } from './app-scope.util';

/** Query params of an app scope (`'all'` sends none) and a date range; `undefined` values are left out. */
export function scopeParams(
  appScope: string,
  range: DateRange,
  extra: Record<string, string | undefined> = {},
): HttpParams {
  const appIds = appList(appScope);
  const values: Record<string, string | undefined> = {
    appIds: appIds?.join(','),
    from: range.from ?? undefined,
    to: range.to ?? undefined,
    ...extra,
  };
  return Object.entries(values).reduce(
    (params, [key, value]) => (value ? params.set(key, value) : params),
    new HttpParams(),
  );
}
