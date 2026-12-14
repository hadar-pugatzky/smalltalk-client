import { QGroup } from './query.types';

export type SearchQueueMeta = {
  state: 'running' | 'queued' | 'pending' | 'idle';
  pending: number;
  next: string;
  progress?: number;
};

export type SavedSearch = {
  id: string;
  name: string;
  appId: string;
  contacts: string[];
  rooms: string[];
  note?: string;
  created: string;
  lastRun: string;
  hits: number;
  pinned?: boolean;
  queue?: SearchQueueMeta;
  tree: QGroup;
  owner?: string;
  shared?: boolean;
  subs?: number;
};

export type Alert = {
  id: string;
  name: string;
  searchId: string;
  channels: string[];
  active: boolean;
  lastTrig: string;
  hits24: number;
};
