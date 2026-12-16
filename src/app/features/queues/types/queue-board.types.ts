export type QueueGroupRow = { q: string; c: string; items: any[] };

export type QueueConfig = {
  order: string[];
  col: Record<string, boolean>;
  hideEmpty: boolean;
  dense: boolean;
  grouped: boolean;
  sort: Record<string, string>;
  hist?: Record<string, boolean>;
};
