import { InjectionToken } from '@angular/core';
import { CxApi } from '../types/cx.types';

/**
 * 3-stage complex search API.
 *  1 · large  → chat ids + per-chat count + totals, PAGE per page (cursor)
 *  2 · medium → fills each row (title, time, snippet, source, first msg)
 *  3 · small  → on open: the matches themselves, for in-chat navigation
 */
export const CX_API = new InjectionToken<CxApi>('CX_API');

export const isAbort = (e: any) => e && e.name === 'AbortError';
