import { ChatSummary } from '@core/types/chat.types';

export type Dropdown = 'app' | 'date' | 'link' | 'saved' | null;

export type GlobalSearchResult = {
  chat: ChatSummary;
  message: any;
  day: any;
  sender: any;
  text: string;
  source: string;
};

/** A piece of a search token as the box draws it: the leading `#` / `@`, an underscore, or the text between them. */
export type SearchTokenPart = { text: string; kind: 'sign' | 'underscore' | 'text' };
