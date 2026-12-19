import { MessageDto } from '../types/api.types';
import { ChatSummary, DateRange } from '../types/chat.types';
import { MatchRecord, RanQuery } from '../types/query.types';
import { SearchHit, SearchPage, SearchQuery, SearchRequest, SearchSlice, SearchType } from '../types/search.types';
import { toDays } from './api-shape.util';
import { appList } from './app-scope.util';
import { allTerms, treeCapsules } from './query.engine';

/** The request for a search's first page. `allAppIds` stands for "every allowed app". */
export function toSearchRequest(
  type: SearchType,
  query: SearchQuery,
  dateRange: DateRange,
  allAppIds: string[],
): SearchRequest {
  const { text, complexQuery, appIds, contactId, chatId } = query;
  return { type, text, complexQuery, appIds: appIds ?? allAppIds, contactId, chatId, dateRange, chatsLoaded: 0 };
}

/** A message as a hit; nobody is "me" in search results. */
export function toSearchHit(message: MessageDto): SearchHit {
  const [{ date, iso, msgs }] = toDays([message], null);
  return {
    id: message.id,
    chatId: message.to.chat_room_id,
    sentAt: message.sent_datetime,
    day: { date, iso },
    message: msgs[0],
  };
}

/** The app picker's id (`'all'`, `'none'`, `'wm'`, `'wm,tg'`) as the request's `appIds`. */
export function toAppIds(appId: string | null | undefined): string[] | null {
  return appList(appId);
}

/** The slice after a page arrives: the first page replaces the hits, later pages add to them. */
export function withPage(slice: SearchSlice, page: SearchPage, isFirst: boolean): Partial<SearchSlice> {
  const base = isFirst ? { ids: [] as SearchSlice['ids'], entityMap: {} as SearchSlice['entityMap'] } : slice;
  const fresh = page.messages.filter((message) => !base.entityMap[message.id]).map(toSearchHit);
  return {
    ids: [...base.ids, ...fresh.map((hit) => hit.id)],
    entityMap: { ...base.entityMap, ...Object.fromEntries(fresh.map((hit) => [hit.id, hit])) },
    total: page.total,
    matchedChats: page.matchedChats,
    chatsLoaded: page.chatsLoaded,
    callState: 'loaded',
  };
}

export function sliceHits(slice: SearchSlice): SearchHit[] {
  return slice.ids.map((id) => slice.entityMap[id]).filter(Boolean);
}

export function sliceHasMore(slice: SearchSlice): boolean {
  return slice.chatsLoaded < slice.matchedChats.length;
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
