import { Chat, ChatDay, DateRange } from '../types/corpus.types';
import { MatchRecord, Query, RanQuery } from '../types/query.types';
import { SearchHit, SearchPage, SearchQuery, SearchRequest, SearchSlice, SearchType } from '../types/search.types';
import { appList, corpus } from '../data/corpus.db';
import { allTerms, runQuery, treeCapsules } from './query.engine';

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

/* ---------- hits → the corpus records the views already render ---------- */
type MessagePlace = { chat: Chat; day: ChatDay; index: number };
const _placeIndex: { chats: Chat[] | null; byMessageId: Map<string, MessagePlace> } = {
  chats: null,
  byMessageId: new Map(),
};

/** message id → where it sits in the loaded corpus (rebuilt when the corpus is reloaded) */
function messagePlaces(): Map<string, MessagePlace> {
  if (_placeIndex.chats !== corpus.chats) {
    _placeIndex.chats = corpus.chats;
    _placeIndex.byMessageId = new Map();
    corpus.chats.forEach((chat) =>
      chat.days.forEach((day) =>
        day.msgs.forEach((message, index) => _placeIndex.byMessageId.set(message.id, { chat, day, index })),
      ),
    );
  }
  return _placeIndex.byMessageId;
}

const recordTime = (matchRecord: MatchRecord): string => matchRecord.day.iso + ' ' + matchRecord.message.t;

/** Match records oldest first, each message once. */
export function mergeMatchRecords(...lists: MatchRecord[][]): MatchRecord[] {
  const byMessageId = new Map(lists.flat().map((matchRecord) => [matchRecord.message.id, matchRecord]));
  return [...byMessageId.values()].sort((first, second) => recordTime(first).localeCompare(recordTime(second)));
}

/** The hits as match records, oldest first; hits the corpus has not loaded are left out. */
export function toMatchRecords(hits: SearchHit[]): MatchRecord[] {
  const places = messagePlaces();
  return hits
    .map((hit) => places.get(hit.id))
    .filter((place): place is MessagePlace => !!place)
    .map(({ chat, day, index }) => ({
      chat,
      day,
      message: day.msgs[index],
      before: day.msgs[index - 1] || null,
      after: day.msgs[index + 1] || null,
    }))
    .sort((first, second) => recordTime(first).localeCompare(recordTime(second)));
}

/* ---------- TEMPORARY: matches in browser-generated fields ----------
 * Voice transcripts, file text and sticker text are generated in the browser (`enrichCorpus`), not stored on the
 * server, so `POST search` cannot find words that are only there. Until it can, the client adds those matches itself.
 */
export function hasGeneratedText(message: any): boolean {
  return !!(message.voiceTranscriptText || (message.fileContent && message.fileContent.text) || message.stickerText);
}

const isInDateRange = (day: ChatDay, dateRange: DateRange): boolean =>
  (!dateRange.from || day.iso >= dateRange.from) && (!dateRange.to || day.iso <= dateRange.to);

/** A complex / general query's matches among messages with generated text, in the date range. */
export function generatedTextMatches(query: Query, dateRange: DateRange): MatchRecord[] {
  return runQuery(query).results.filter(
    (matchRecord) => hasGeneratedText(matchRecord.message) && isInDateRange(matchRecord.day, dateRange),
  );
}

/** A complex / general search slice (plus `extraMatches`) in the shape the result views use; `null` without a query. */
export function toRanQuery(slice: SearchSlice, extraMatches: MatchRecord[] = []): RanQuery | null {
  const complexQuery = slice.query?.complexQuery;
  if (!complexQuery) {
    return null;
  }
  return {
    results: mergeMatchRecords(toMatchRecords(sliceHits(slice)), extraMatches),
    terms: allTerms(complexQuery.tree),
    capsules: treeCapsules(complexQuery.tree),
    at: 0,
  };
}
