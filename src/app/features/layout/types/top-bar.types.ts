import { Chat } from '@core/types/corpus.types';

export type Dropdown = 'app' | 'date' | 'link' | 'saved' | null;

export type GlobalSearchResult = { chat: Chat; msg: any; day: any; sender: any; text: string; src: string };
