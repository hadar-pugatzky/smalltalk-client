import { ChatSummary, DateRange } from '../types/chat.types';
import { MatchRecord, RanQuery } from '../types/query.types';
import { SearchHit, SearchPage, SearchQuery, SearchRequest, SearchSlice, SearchType } from '../types/search.types';
import { appList } from './app-scope.util';
import { allTerms, treeCapsules } from './query.engine';

/** The `POST search` body for one page of a search. */
export function toSearchRequest(
  type: SearchType,
  query: SearchQuery,
  dateRange: DateRange,
  skip: number,
  limit: number,
): SearchRequest {
  const complexQuery = query.complexQuery;
  return {
    type,
    text: query.text || undefined,
    tree: complexQuery?.tree,
    appIds: query.appIds,
    contactId: query.contactId,
    chatId: query.chatId,
    chatIds: complexQuery?.rooms?.length ? complexQuery.rooms : undefined,
    senderIds: complexQuery?.contacts?.length ? complexQuery.contacts : undefined,
    dateRange: { from: dateRange.from, to: dateRange.to },
    skip,
    limit,
  };
}

/** The app picker's id (`'all'`, `'none'`, `'wm'`, `'wm,tg'`) as the request's `appIds`. */
export function toAppIds(appId: string | null | undefined): string[] | null {
  return appList(appId);
}

/** The slice after a page arrives: the first page replaces the hits, later pages add to them. */
export function withPage(slice: SearchSlice, page: SearchPage, skip: number): Partial<SearchSlice> {
  const base = skip === 0 ? { ids: [] as SearchSlice['ids'], entityMap: {} as SearchSlice['entityMap'] } : slice;
  const fresh = page.items.filter((hit) => !base.entityMap[hit.id]);
  return {
    ids: [...base.ids, ...fresh.map((hit) => hit.id)],
    entityMap: fresh.reduce((entityMap, hit) => ({ ...entityMap, [hit.id]: hit }), base.entityMap),
    total: page.total,
    skip,
    callState: 'loaded',
  };
}

export function sliceHits(slice: SearchSlice): SearchHit[] {
  return slice.ids.map((id) => slice.entityMap[id]).filter(Boolean);
}

export function sliceHasMore(slice: SearchSlice): boolean {
  return slice.ids.length < slice.total;
}

export function isSearchLoading(slice: SearchSlice): boolean {
  return slice.callState === 'loading';
}

export function searchError(slice: SearchSlice): string | null {
  return typeof slice.callState === 'object' ? slice.callState.error : null;
}

/* ---------- hits → the match records the views render ---------- */
const recordTime = (matchRecord: MatchRecord): string => matchRecord.day.iso + ' ' + matchRecord.message.t;

/** The hits as match records, oldest first; a hit whose chat is not in the store is left out. */
export function toMatchRecords(
  hits: SearchHit[],
  chatById: (chatId: string) => ChatSummary | undefined,
): MatchRecord[] {
  return hits
    .map((hit) => ({ hit, chat: chatById(hit.chatId) }))
    .filter((entry): entry is { hit: SearchHit; chat: ChatSummary } => !!entry.chat)
    .map(({ hit, chat }) => ({ chat, day: hit.day, message: hit.message, before: null, after: null }))
    .sort((first, second) => recordTime(first).localeCompare(recordTime(second)));
}

/** A complex / general search slice in the shape the result views use; `null` without a query. */
export function toRanQuery(slice: SearchSlice, chatById: (chatId: string) => ChatSummary | undefined): RanQuery | null {
  const complexQuery = slice.query?.complexQuery;
  if (!complexQuery) {
    return null;
  }
  return {
    results: toMatchRecords(sliceHits(slice), chatById),
    terms: allTerms(complexQuery.tree),
    capsules: treeCapsules(complexQuery.tree),
    at: 0,
  };
}
