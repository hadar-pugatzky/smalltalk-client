import { InjectionToken } from '@angular/core';
import { Chat } from '../models/corpus.models';
import { CxFilters, CxModes } from '../domain/facets';
import { MatchRec, RanQuery } from '../domain/query-engine';

/**
 * 3-stage complex search API.
 *  1 · large  → chat ids + per-chat count + totals, PAGE per page (cursor)
 *  2 · medium → fills each row (title, time, snippet, source, first msg)
 *  3 · small  → on open: the matches themselves, for in-chat navigation
 */
export const CXS_PAGE = 20;

export interface CxStage1Req { ran: RanQuery; filters: CxFilters; modes: CxModes; sort: string; cursor?: number; signal?: AbortSignal; }
export interface CxStage1Res { total: number; chats: number; before: number; items: { chatId: string; n: number }[]; next: number | null; }
export interface CxRow { err?: boolean; chat?: Chat; msgId?: string; t?: string; src?: string; snippet?: string; attach?: boolean; }

export interface CxApi {
  stage1(req: CxStage1Req): Promise<CxStage1Res>;
  stage2(req: CxStage1Req & { chatIds: string[] }): Promise<Record<string, CxRow>>;
  stage3(req: { ran: RanQuery; filters: CxFilters; modes: CxModes; chatId: string; signal?: AbortSignal }): Promise<MatchRec[]>;
}

export const CX_API = new InjectionToken<CxApi>('CX_API');

export const isAbort = (e: any) => e && e.name === 'AbortError';
