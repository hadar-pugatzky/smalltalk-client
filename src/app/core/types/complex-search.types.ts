import { MatchRecord, RanQuery } from './query.types';
import { ComplexSearchFilters, ComplexSearchModes } from './facets.types';
import { Chat } from './corpus.types';

export type ComplexSearchStage1Request = {
  ranQuery: RanQuery;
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
  items: { chatId: string; count: number }[];
  next: number | null;
};

export type ComplexSearchRow = {
  isError?: boolean;
  chat?: Chat;
  messageId?: string;
  time?: string;
  source?: string;
  snippet?: string;
  hasAttachment?: boolean;
};

export type ComplexSearchApi = {
  stage1(request: ComplexSearchStage1Request): Promise<ComplexSearchStage1Results>;
  stage2(request: ComplexSearchStage1Request & { chatIds: string[] }): Promise<Record<string, ComplexSearchRow>>;
  stage3(request: {
    ranQuery: RanQuery;
    filters: ComplexSearchFilters;
    modes: ComplexSearchModes;
    chatId: string;
    signal?: AbortSignal;
  }): Promise<MatchRecord[]>;
};

export type ComplexSearchStagedState = {
  phase: 's1' | 'ready' | 'error' | 'cancelled';
  items: { chatId: string; count: number }[];
  rows: Record<string, ComplexSearchRow>;
  next: number | null;
  more: boolean;
  total?: number;
  chats?: number;
  before?: number;
  stopped?: boolean;
};
