import { ChatroomDto, MessageDto } from './api.types';

/* The `/complex-search` request and answers (smalltalk-server's docs/inner-api-reference.md). */

export type SearchWord = { value: string; operator: 'must' | 'mustNot' | 'optional' };

export type TermRecursiveQuery = { logic: 'and' | 'or'; query: (TermRecursiveQuery | { words: SearchWord[] })[] };

export type ContactChip = { id: string; value: string; operator: 'mustNot' | 'optional' };

export type ContactCondition = {
  contactIds: ContactChip[];
  chatRoomIds: ContactChip[];
  condition: TermRecursiveQuery;
};

export type ContactRecursiveQuery = { logic: 'and' | 'or'; query: (ContactRecursiveQuery | ContactCondition)[] };

export type ComplexCondition = { oneWay: boolean; recursiveQuery: ContactRecursiveQuery };

/** What every search body holds; a search covers one application. */
export type ComplexSearchBody = { query: ComplexCondition; dateRange: [string, string]; application: string };

/** A chatroom with matches; `to` / `from` are `original_id`s. */
export type BigSearchRowDto = { to: string; from?: string; confirmedMessageCount: number };

export type BigSearchDto = { data: BigSearchRowDto[]; totalCount: number };

export type SmallSearchRowDto = { to: ChatroomDto; lastConfirmedMessage: MessageDto };

/** `GET /chatroom/search` */
export type ChatroomSearchDto = { count: number; data: MessageDto[] };

/** `GET /chatroom/combined-search`; only the messages are read. */
export type CombinedSearchDto = {
  count: { messages: number };
  data: { type: 'chatroom' | 'user' | 'message' | 'sender_message'; data: unknown }[];
};
