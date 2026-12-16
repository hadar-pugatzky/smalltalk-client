import { Chat } from '@core/types/corpus.types';

export type Dropdown = 'app' | 'date' | 'link' | 'saved' | null;

export type GlobalSearchResult = { chat: Chat; message: any; day: any; sender: any; text: string; source: string };
