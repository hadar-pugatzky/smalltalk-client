import { QueryNode } from '@core/types/query.types';

export type TreeOperator =
  { k: 'upd'; id: string; patch: any } | { k: 'rm'; id: string } | { k: 'add'; groupId: string; child: QueryNode };

export type PickOption = { id: string; label: string; color?: string; sub?: string };
