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
