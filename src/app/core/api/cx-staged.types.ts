import { CxRow } from './cx.types';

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
