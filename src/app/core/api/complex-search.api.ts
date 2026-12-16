import { InjectionToken } from '@angular/core';
import { ComplexSearchApi } from '../types/complex-search.types';

/**
 * 3-stage complex search API.
 *  1 · large  → chat ids + per-chat count + totals, PAGE per page (cursor)
 *  2 · medium → fills each row (title, time, snippet, source, first msg)
 *  3 · small  → on open: the matches themselves, for in-chat navigation
 */
export const COMPLEX_SEARCH_API = new InjectionToken<ComplexSearchApi>('CX_API');

export const isAbort = (error: any) => error && error.name === 'AbortError';
