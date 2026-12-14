import { QNode } from '@core/domain/query.types';

export type TreeOp =
  { k: 'upd'; id: string; patch: any } | { k: 'rm'; id: string } | { k: 'add'; groupId: string; child: QNode };
