import { EntityState } from '@ngrx/signals/entities';
import { ChatroomDto, MessageDto } from './api.types';
import { ChatDay, DateRange, Message } from './chat.types';
import { Query } from './query.types';

/**
 * The four searches. They differ in scope (see `SearchService` for the endpoints):
 * - `complexSearch`: the complex-search window's query
 * - `generalSearch`: the top bar
 * - `combinedSearchQuery`: the search under the "צ׳אטים" title, inside the picked contact's chats
 * - `chatSearch`: find in the open chat
 */
export type SearchType = 'complexSearch' | 'generalSearch' | 'combinedSearchQuery' | 'chatSearch';

/** The searches whose results show as chat rows in the chats column. */
export type ResultsSearchType = Extract<SearchType, 'complexSearch' | 'generalSearch'>;

/** Where a search's request stands. */
export type CallState = 'init' | 'loading' | 'loaded' | { error: string };

/** What a search asks for. Which scope fields are set depends on its `SearchType`. */
export type SearchQuery = {
  /** the text as typed (top bar, chats search, find in chat) */
  text: string;
  /** complex / general search: the query as built or parsed, with its tree, rooms and contacts */
  complexQuery?: Query;
  /** applications to search in; `null` = every allowed one */
  appIds?: string[] | null;
  /** `combinedSearchQuery`: the picked contact */
  contactId?: string;
  /** `chatSearch`: the open chat */
  chatId?: string;
};

/** One matching message and its local day. */
export type SearchHit = {
  id: string;
  chatId: string;
  sentAt: string;
  day: Pick<ChatDay, 'date' | 'iso'>;
  message: Message;
};

/** A chat with matches, as a complex search lists it; `originalId` is its id in the source app. */
export type MatchedChat = { appId: string; originalId: string; count: number };

/** One page of matching messages (`total` counts all pages) and the rooms they bring. */
export type SearchPage = {
  messages: MessageDto[];
  total: number;
  rooms: ChatroomDto[];
  /** complex / general search: every chat with matches, and how many of them are loaded */
  matchedChats: MatchedChat[];
  chatsLoaded: number;
};

/** One search's state: its hits (as entities), what it asked for, and where the request stands. */
export type SearchSlice = EntityState<SearchHit> & {
  query: SearchQuery | null;
  callState: CallState;
  total: number;
  matchedChats: MatchedChat[];
  chatsLoaded: number;
};

export type SearchState = {
  /** sent with every search */
  dateRange: DateRange;
  searchMapper: Record<SearchType, SearchSlice>;
};

/** One page of a search, as `SearchService` runs it. */
export type SearchRequest = {
  type: SearchType;
  text: string;
  complexQuery?: Query;
  /** the applications searched */
  appIds: string[];
  contactId?: string;
  chatId?: string;
  dateRange: DateRange;
  /** absent for the first page */
  matchedChats?: MatchedChat[];
  chatsLoaded: number;
};
