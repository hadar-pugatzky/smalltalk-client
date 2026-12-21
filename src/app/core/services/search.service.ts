import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable, forkJoin, from, map, mergeMap, of, switchMap, toArray } from 'rxjs';
import { API_BASE } from '../consts/app.consts';
import {
  CONTACT_SEARCH_PAGE_SIZE,
  MATCH_PAGE_SIZE,
  PARALLEL_CHAT_LOADS,
  SEARCH_CHATS_PER_PAGE,
} from '../consts/search.consts';
import { toComplexCondition, toDateRange, runnableQuery } from '../domain/complex-request.util';
import { windowParams } from '../domain/day-label.util';
import { evaluateNode } from '../domain/query.engine';
import { toSearchHit } from '../domain/search.util';
import { MessageDto } from '../types/api.types';
import {
  BigSearchDto,
  ChatroomSearchDto,
  CombinedSearchDto,
  ComplexSearchBody,
  SmallSearchRowDto,
} from '../types/complex-search-api.types';
import { DateRange } from '../types/chat.types';
import { MatchRecord, QueryGroup } from '../types/query.types';
import { MatchedChat, SearchPage, SearchRequest } from '../types/search.types';

const EMPTY_PAGE: SearchPage = { messages: [], total: 0, rooms: [], matchedChats: [], chatsLoaded: 0 };

/**
 * The four searches. Complex and general search find chats (`/complex-search/big-search`), then load the matching
 * messages of a few chats at a time; the searches inside a contact's chats or one chat get their messages at once.
 */
@Injectable({ providedIn: 'root' })
export class SearchService {
  constructor(private readonly _httpClient: HttpClient) {}

  /** One page; pass the previous page's `matchedChats` and `chatsLoaded` to get the next one. */
  public search(request: SearchRequest): Observable<SearchPage> {
    if (request.type === 'chatSearch') {
      return this._chatSearch(request);
    }
    if (request.type === 'combinedSearchQuery') {
      return this._contactSearch(request);
    }
    const tree = request.complexQuery && runnableQuery(request.complexQuery);
    if (!tree) {
      return of(EMPTY_PAGE);
    }
    const matchedChats = request.matchedChats
      ? of(request.matchedChats)
      : /* the chats with the most matches first, like the results list */
        this._matchedChats(request, tree).pipe(
          map((chats) => chats.sort((first, second) => second.count - first.count)),
        );
    return matchedChats.pipe(switchMap((chats) => this._matchesPage(request, tree, chats)));
  }

  /** The newest matching message of each chat, newest first: what the top bar shows while typing. */
  public preview(request: SearchRequest, limit: number): Observable<SearchPage> {
    const tree = request.complexQuery && runnableQuery(request.complexQuery);
    if (!tree) {
      return of(EMPTY_PAGE);
    }
    return this._matchedChats(request, tree).pipe(
      switchMap((chats) => this._expand(request, tree, chats.slice(0, limit))),
      map((rows) => ({
        ...EMPTY_PAGE,
        rooms: rows.map((row) => row.to),
        messages: rows
          .map((row) => row.lastConfirmedMessage)
          .sort((first, second) => second.sent_datetime.localeCompare(first.sent_datetime)),
      })),
    );
  }

  /** The newest message of the chat, not after `until`, that `tree` matches; `null` when none of the last ones does. */
  public newestMatch(chatId: string, tree: QueryGroup, until: string): Observable<MessageDto | null> {
    return this._httpClient
      .get<MessageDto[]>(`${API_BASE}/message`, {
        params: { chatRoomId: chatId, toDatetime: until, limit: MATCH_PAGE_SIZE },
      })
      .pipe(map((messages) => messages.find((message) => this._isMatch(message, tree)) ?? null));
  }

  private _chatSearch({ chatId, text, dateRange }: SearchRequest): Observable<SearchPage> {
    return this._httpClient
      .get<ChatroomSearchDto>(`${API_BASE}/chatroom/search`, {
        params: { chatRoomId: chatId ?? '', phrase: text.trim(), ...windowParams(dateRange) },
      })
      .pipe(map(({ count, data }) => ({ ...EMPTY_PAGE, messages: data, total: count })));
  }

  /** The messages whose text matches, in the contact's chats and the searched applications. */
  private _contactSearch(request: SearchRequest, skip = 0, previous: MessageDto[] = []): Observable<SearchPage> {
    const { contactId, text, dateRange, appIds } = request;
    return this._httpClient
      .get<CombinedSearchDto>(`${API_BASE}/chatroom/combined-search`, {
        params: {
          userIds: JSON.stringify([contactId]),
          search: text.trim(),
          ...windowParams(dateRange),
          skip,
          limit: CONTACT_SEARCH_PAGE_SIZE,
        },
      })
      .pipe(
        switchMap(({ count, data }) => {
          const messages = [
            ...previous,
            ...data
              .filter((item) => item.type === 'message')
              .map((item) => item.data as MessageDto)
              .filter((message) => appIds.includes(message.application)),
          ];
          const next = skip + CONTACT_SEARCH_PAGE_SIZE;
          return next < count.messages
            ? this._contactSearch(request, next, messages)
            : of({ ...EMPTY_PAGE, messages, total: messages.length });
        }),
      );
  }

  /** Every chat with matches, per application newest first. */
  private _matchedChats({ appIds, dateRange }: SearchRequest, tree: QueryGroup): Observable<MatchedChat[]> {
    if (!appIds.length) {
      return of([]);
    }
    return forkJoin(
      appIds.map((appId) =>
        this._httpClient
          .post<BigSearchDto>(`${API_BASE}/complex-search/big-search`, this._body(appId, tree, dateRange))
          .pipe(map(({ data }) => this._mergeSenders(appId, data))),
      ),
    ).pipe(map((lists) => lists.flat()));
  }

  /** A chat comes once per matching sender when the query names senders; here it is one chat. */
  private _mergeSenders(appId: string, rows: BigSearchDto['data']): MatchedChat[] {
    const counts = rows.reduce<Map<string, number>>(
      (totals, row) => totals.set(row.to, (totals.get(row.to) ?? 0) + row.confirmedMessageCount),
      new Map(),
    );
    return [...counts].map(([originalId, count]) => ({ appId, originalId, count }));
  }

  private _matchesPage(request: SearchRequest, tree: QueryGroup, chats: MatchedChat[]): Observable<SearchPage> {
    const chatsLoaded = Math.min(chats.length, request.chatsLoaded + SEARCH_CHATS_PER_PAGE);
    const total = chats.reduce((sum, chat) => sum + chat.count, 0);
    return this._expand(request, tree, chats.slice(request.chatsLoaded, chatsLoaded)).pipe(
      switchMap((rows) =>
        from(rows).pipe(
          mergeMap(({ to, lastConfirmedMessage, count }) => {
            return count > 1 ? this._matchesIn(to.id, request.dateRange, tree, count) : of([lastConfirmedMessage]);
          }, PARALLEL_CHAT_LOADS),
          toArray(),
          map((lists) => ({
            messages: lists.flat(),
            rooms: rows.map((row) => row.to),
            total,
            matchedChats: chats,
            chatsLoaded,
          })),
        ),
      ),
    );
  }

  /** The chats with their newest match; one whose matches are gone by now is left out. */
  private _expand(
    { dateRange }: SearchRequest,
    tree: QueryGroup,
    chats: MatchedChat[],
  ): Observable<(SmallSearchRowDto & { count: number })[]> {
    const appIds = [...new Set(chats.map((chat) => chat.appId))];
    if (!appIds.length) {
      return of([]);
    }
    return forkJoin(
      appIds.map((appId) => {
        const appChats = chats.filter((chat) => chat.appId === appId);
        const counts = new Map(appChats.map((chat) => [chat.originalId, chat.count]));
        return this._httpClient
          .post<SmallSearchRowDto[]>(`${API_BASE}/complex-search/small-search`, {
            ...this._body(appId, tree, dateRange),
            results: appChats.map((chat) => ({ to: chat.originalId })),
          })
          .pipe(map((rows) => rows.map((row) => ({ ...row, count: counts.get(row.to.original_id) ?? 1 }))));
      }),
    ).pipe(map((lists) => lists.flat()));
  }

  /** Reads the chat from its newest message back until all `count` matches are found. */
  private _matchesIn(
    chatId: string,
    range: DateRange,
    tree: QueryGroup,
    count: number,
    skip = 0,
    previous: MessageDto[] = [],
  ): Observable<MessageDto[]> {
    return this._httpClient
      .get<MessageDto[]>(`${API_BASE}/message`, {
        params: { chatRoomId: chatId, ...windowParams(range), skip, limit: MATCH_PAGE_SIZE },
      })
      .pipe(
        switchMap((page) => {
          const found = [...previous, ...page.filter((message) => this._isMatch(message, tree))];
          return found.length < count && page.length === MATCH_PAGE_SIZE
            ? this._matchesIn(chatId, range, tree, count, skip + MATCH_PAGE_SIZE, found)
            : of(found);
        }),
      );
  }

  private _isMatch(message: MessageDto, tree: QueryGroup): boolean {
    const hit = toSearchHit(message);
    const matchRecord = { chat: { id: hit.chatId }, day: hit.day, message: hit.message } as MatchRecord;
    return evaluateNode(tree, matchRecord);
  }

  private _body(application: string, tree: QueryGroup, range: DateRange): ComplexSearchBody {
    return { query: toComplexCondition(tree), dateRange: toDateRange(range), application };
  }
}
