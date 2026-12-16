export type QueueGroupRow = { queueId: string; chatId: string; items: any[] };

export type QueueConfig = {
  order: string[];
  collapsed: Record<string, boolean>;
  hideEmpty: boolean;
  dense: boolean;
  grouped: boolean;
  sort: Record<string, string>;
  showHistory?: Record<string, boolean>;
};
