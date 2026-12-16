import { MatchRecord, RanQuery } from './query.types';
import { ComplexSearchFilters, ComplexSearchModes } from './facets.types';
import { Chat } from './corpus.types';

export type ComplexSearchStage1Request = {
  ran: RanQuery;
  filters: ComplexSearchFilters;
  modes: ComplexSearchModes;
  sort: string;
  cursor?: number;
  signal?: AbortSignal;
};

export type ComplexSearchStage1Results = {
  total: number;
  chats: number;
  before: number;
  items: { chatId: string; n: number }[];
  next: number | null;
};

export type ComplexSearchRow = {
  err?: boolean;
  chat?: Chat;
  msgId?: string;
  t?: string;
  src?: string;
  snippet?: string;
  attach?: boolean;
};

export type ComplexSearchApi = {
  stage1(request: ComplexSearchStage1Request): Promise<ComplexSearchStage1Results>;
  stage2(request: ComplexSearchStage1Request & { chatIds: string[] }): Promise<Record<string, ComplexSearchRow>>;
  stage3(request: {
    ran: RanQuery;
    filters: ComplexSearchFilters;
    modes: ComplexSearchModes;
    chatId: string;
    signal?: AbortSignal;
  }): Promise<MatchRecord[]>;
};

export type ComplexSearchStagedState = {
  phase: 's1' | 'ready' | 'error' | 'cancelled';
  items: { chatId: string; n: number }[];
  rows: Record<string, ComplexSearchRow>;
  next: number | null;
  more: boolean;
  total?: number;
  chats?: number;
  before?: number;
  stopped?: boolean;
};
