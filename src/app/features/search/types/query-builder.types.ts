import { QNode } from '@core/types/query.types';

export type TreeOp =
  { k: 'upd'; id: string; patch: any } | { k: 'rm'; id: string } | { k: 'add'; groupId: string; child: QNode };

export type NlPart = { t: string; cls: string };

export type PickOpt = { id: string; label: string; color?: string; sub?: string };
