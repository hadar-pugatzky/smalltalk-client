import { Reads } from './read-receipts.util';

/** The analyst a team search or queue belongs to (saved searches, alerts and queues come from the server). */
export function analyst(id: string) {
  return Reads.byId[id] || { id, name: 'אנליסט', letter: '?', color: '#888', role: '' };
}
