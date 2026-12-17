import { EntityState } from '@ngrx/signals/entities';
import { ChatDay, ChatSummaryDto, DateRange, Message, Person } from './chat.types';
import { Query, QueryGroup } from './query.types';

/**
 * The four searches. They share one server endpoint (`POST search`) and differ in scope:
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

/** One matching message, as the server returns it: the message itself and its local day. */
export type SearchHit = {
  id: string;
  chatId: string;
  sentAt: string;
  day: Pick<ChatDay, 'date' | 'iso'>;
  message: Message;
};

/** One page of hits and the total, with the chats and people the hits mention. */
export type SearchPage = {
  items: SearchHit[];
  total: number;
  chats: Record<string, ChatSummaryDto>;
  people: Record<string, Person>;
};

/** One search's state: its hits (as entities), what it asked for, and where the request stands. */
export type SearchSlice = EntityState<SearchHit> & {
  query: SearchQuery | null;
  callState: CallState;
  skip: number;
  limit: number;
  total: number;
};

export type SearchState = {
  /** sent with every search */
  dateRange: DateRange;
  searchMapper: Record<SearchType, SearchSlice>;
};

/** The body of `POST search`. */
export type SearchRequest = {
  type: SearchType;
  text?: string;
  tree?: QueryGroup;
  appIds?: string[] | null;
  contactId?: string;
  chatId?: string;
  chatIds?: string[];
  senderIds?: string[];
  dateRange: { from: string | null; to: string | null };
  skip: number;
  limit: number;
};
