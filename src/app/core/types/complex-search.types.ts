import { ChatSummary } from './chat.types';

/** One chat row of the complex / general search results. */
export type ComplexSearchRow = {
  chat: ChatSummary;
  messageId: string;
  time: string;
  source?: string;
  snippet: string;
  hasAttachment: boolean;
};

/** The complex / general search results as the chats column shows them: one row per chat. */
export type ComplexSearchResultsView = {
  phase: 'loading' | 'ready' | 'error' | 'cancelled';
  items: { chatId: string; count: number }[];
  rows: Record<string, ComplexSearchRow>;
  /** more hits are on the server */
  hasMore: boolean;
  /** the next page is loading */
  isLoadingMore: boolean;
  /** matching messages: after the filters when any are applied, else the server's total */
  total: number;
  chats: number;
  /** matching messages before the filters */
  before: number;
};
