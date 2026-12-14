import { Chat } from '@core/types/corpus.types';

export type Dd = 'app' | 'date' | 'link' | 'saved' | null;

export type GsResult = { chat: Chat; msg: any; day: any; sender: any; text: string; src: string };
