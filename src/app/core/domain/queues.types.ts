export type Queue = {
  id: string;
  searchId: string;
  name: string;
  col: string;
  mine?: boolean;
  owner?: string;
  active: boolean;
  words: string[];
  max?: number;
};

export type QueueItem = {
  id: string;
  q: string;
  chatId: string;
  msgId: string;
  sender: string;
  hit: string;
  sent: string;
  qt: string;
  day: string;
  iso: string;
  key: string;
};

export type SeenRec = { by: string; at: string };

export type QueueStateLike = { queues: Queue[]; qSeen: Record<string, SeenRec> };
