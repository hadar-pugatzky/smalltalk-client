import { QueryNode } from '@core/types/query.types';

export type TreeOperator =
  { kind: 'update'; id: string; patch: any } | { kind: 'remove'; id: string } | { kind: 'add'; groupId: string; child: QueryNode };

export type PickOption = { id: string; label: string; color?: string; subtitle?: string };
