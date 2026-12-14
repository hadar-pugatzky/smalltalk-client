import { MatchRec, RanQuery } from './query.types';
import { CxFilters, CxModes } from './facets.types';
import { Chat } from './corpus.types';

export type CxStage1Req = {
  ran: RanQuery;
  filters: CxFilters;
  modes: CxModes;
  sort: string;
  cursor?: number;
  signal?: AbortSignal;
};

export type CxStage1Res = {
  total: number;
  chats: number;
  before: number;
  items: { chatId: string; n: number }[];
  next: number | null;
};

export type CxRow = {
  err?: boolean;
  chat?: Chat;
  msgId?: string;
  t?: string;
  src?: string;
  snippet?: string;
  attach?: boolean;
};

export type CxApi = {
  stage1(req: CxStage1Req): Promise<CxStage1Res>;
  stage2(req: CxStage1Req & { chatIds: string[] }): Promise<Record<string, CxRow>>;
  stage3(req: {
    ran: RanQuery;
    filters: CxFilters;
    modes: CxModes;
    chatId: string;
    signal?: AbortSignal;
  }): Promise<MatchRec[]>;
};

export type CxStagedState = {
  phase: 's1' | 'ready' | 'error' | 'cancelled';
  items: { chatId: string; n: number }[];
  rows: Record<string, CxRow>;
  next: number | null;
  more: boolean;
  total?: number;
  chats?: number;
  before?: number;
  stopped?: boolean;
};
