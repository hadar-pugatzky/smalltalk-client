import { D, TZ } from '../data/db';
import { Reads } from './reads';

/**
 * Queues (תורים): a queue sits on a saved search; the server pushes matching
 * messages in, and they stay until someone marks them seen (shared for the team).
 */
export interface Queue { id: string; searchId: string; name: string; col: string; mine?: boolean; owner?: string; active: boolean; words: string[]; max?: number; }
export interface QueueItem { id: string; q: string; chatId: string; msgId: string; sender: string; hit: string; sent: string; qt: string; day: string; iso: string; key: string; }
export interface SeenRec { by: string; at: string; }
export interface QueueStateLike { queues: Queue[]; qSeen: Record<string, SeenRec>; }

export const Q_COLORS = ['#2a9d8f', '#d58a3a', '#a35bd5', '#5b7bd5', '#8a8f3a', '#c75b8a', '#3a8fb5'];
export const SEED_QUEUES: Queue[] = [
  { id: 'q1', searchId: 's1', name: 'משלוחים ומספרי מעקב', col: Q_COLORS[0], mine: true, active: true, words: ['משלוח', 'מעקב', 'tracking', 'الشحنة', 'التتبع', 'packing'] },
  { id: 'q2', searchId: 's2', name: 'תשלומים במזומן', col: Q_COLORS[1], mine: true, active: true, words: ['מזומן', 'כסף', 'הועבר', 'תשלום', 'העברתי'] },
  { id: 'q3', searchId: 's3', name: 'חלקי חילוף — מקור רוסי', col: Q_COLORS[2], mine: true, active: true, words: ['детали', 'запчасти', 'доставк', 'склад', 'груз'] },
  { id: 'q4', searchId: 'ts1', name: 'העברות בנקאיות מחו״ל', col: Q_COLORS[3], owner: 'a_ro', active: true, words: ['wire transfer', 'בחו״ל', 'iban', 'تحويل', 'حوالة', 'swift'] },
  { id: 'q5', searchId: 'ts2', name: 'גיוס בקבוצות טלגרם', col: Q_COLORS[4], owner: 'a_ta', active: true, words: ['הצטרפו'] },
];

const fmt = (n: number) => String(Math.floor(n / 60)).padStart(2, '0') + ':' + String(n % 60).padStart(2, '0');
const cache: Record<string, QueueItem[]> = {};

function itemsOf(q: Queue | null | undefined): QueueItem[] {
  if (!q) return [];
  if (cache[q.id]) return cache[q.id];
  const W = (q.words || []).map(w => w.toLowerCase()), hits: any[] = [];
  if (W.length) D.chats.forEach(c => c.days.forEach(d => (d.msgs || []).forEach(m => {
    const t = m.text || '', lt = t.toLowerCase(), w = W.find(x => lt.includes(x));
    if (w && m.t) hits.push({ c, d, m, hit: t.substr(lt.indexOf(w), w.length) });
  })));
  hits.sort((a, b) => ((b.d.iso || '') + b.m.t).localeCompare((a.d.iso || '') + a.m.t));
  return cache[q.id] = hits.slice(0, q.max || 99).map((h, k) => {
    const [hh, mm] = h.m.t.split(':').map(Number), mn = Math.min(1439, hh * 60 + mm + ((k * 7 + h.m.id.length * 3) % 31) + 2);
    return { id: q.id + '|' + h.m.id, q: q.id, chatId: h.c.id, msgId: h.m.id, sender: h.m.sender, hit: h.hit, sent: h.m.t, qt: fmt(mn), day: h.d.date, iso: h.d.iso, key: (h.d.iso || '') + fmt(mn) };
  });
}
const active = (s: QueueStateLike) => (s.queues || []).filter(q => q.active);
const pend = (s: QueueStateLike, qid: string) => itemsOf((s.queues || []).find(x => x.id === qid)).filter(i => !(s.qSeen || {})[i.id]);
const total = (s: QueueStateLike) => active(s).reduce((n, q) => n + pend(s, q.id).length, 0);
function seed(queues: Queue[]): Record<string, SeenRec> {
  const o: Record<string, SeenRec> = {}, by = ['a_ro', 'a_ta', 'a_mi'];
  queues.forEach((q, qi) => { const it = itemsOf(q); if (it.length > 3) o[it[it.length - 1].id] = { by: by[qi % 3], at: '08:' + String(10 + qi * 7) }; });
  return o;
}
const now = () => { const d = new Date(); return fmt(d.getHours() * 60 + d.getMinutes()); };
/* entry time: relative up to a week, then the date only */
const entryAt = (it: QueueItem) => it.iso ? new Date(it.iso + 'T' + it.qt + ':00') : null;
const entry = (it: QueueItem): string => {
  const t = entryAt(it); if (!t || isNaN(+t)) return (it.day && it.day !== 'היום' ? it.day + ' ' : '') + TZ(it.qt);
  const m = Math.max(0, Math.floor((Date.now() - +t) / 6e4));
  if (m < 1) return 'עכשיו';
  if (m < 60) return m === 1 ? 'לפני דקה' : 'לפני ' + m + ' דק׳';
  const h = Math.floor(m / 60); if (h < 24) return h === 1 ? 'לפני שעה' : h === 2 ? 'לפני שעתיים' : 'לפני ' + h + ' שע׳';
  const d0 = new Date(); d0.setHours(0, 0, 0, 0); const dd = Math.round((+d0 - +new Date(it.iso + 'T00:00:00')) / 864e5);
  if (dd <= 1) return 'אתמול';
  if (dd < 7) return dd === 2 ? 'לפני יומיים' : 'לפני ' + dd + ' ימים';
  const [y, mo, da] = it.iso.split('-'); return da + '.' + mo + '.' + y.slice(2);
};
const entryFull = (it: QueueItem) => { const [y, mo, da] = (it.iso || '').split('-'); return 'נכנס לתור ' + (it.iso ? da + '.' + mo + '.' + y.slice(2) + ' ' : '') + TZ(it.qt); };
const owner = (q: Queue) => q.mine ? 'שלי' : (Reads.byId[q.owner!] || ({} as any)).name || 'צוות';
const byName = (id: string) => id === 'me' ? 'על ידך' : 'ע״י ' + ((Reads.byId[id] || ({} as any)).name || 'חבר צוות');

export const STQ = { itemsOf, active, pend, total, seed, now, entry, entryFull, owner, byName };

export const qpName = (id: string) => { const p: any = D.P[id]; return p ? (p.baseName || p.name) : id; };
export const qpMsgText = (m: any) => (m && (m.text || (m.attach ? m.attach.name : ''))) || '';
