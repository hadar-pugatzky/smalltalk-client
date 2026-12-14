import { D } from '../data/db';
import { MatchRec, hitTerms } from './query-engine';

/* ============================================================
   Post-search facets — filter categories over complex-search results
   ============================================================ */

export const corpusToday = () => D.today || '2024-09-12';
const WD: Record<string, number> = { 'יום ראשון': 0, 'יום שני': 1, 'יום שלישי': 2, 'יום רביעי': 3, 'יום חמישי': 4, 'יום שישי': 5, 'יום שבת': 6 };
export const dISO = (d: Date) => d.toISOString().slice(0, 10);
export function dayDate(label: string): string {
  const t = new Date(corpusToday() + 'T00:00:00Z');
  if (label === 'היום') return dISO(t);
  if (label === 'אתמול') { t.setUTCDate(t.getUTCDate() - 1); return dISO(t); }
  const dm = /^(\d{2})\.(\d{2})\.(\d{4})$/.exec(label || '');
  if (dm) return `${dm[3]}-${dm[2]}-${dm[1]}`;
  const wd = WD[label];
  if (wd === undefined) return dISO(t);
  let back = (t.getUTCDay() - wd + 7) % 7; if (back === 0) back = 7;
  t.setUTCDate(t.getUTCDate() - back);
  return dISO(t);
}
export const fmtD = (iso: string) => { if (!iso) return ''; const [y, m, d] = iso.split('-'); return `${d}.${m}.${y.slice(2)}`; };
export const recDate = (r: MatchRec) => r.day.iso || dayDate(r.day.date);

export interface AttKind { id: string; label: string; icon: string; }
export const ATT_KINDS: AttKind[] = [
  { id: 'image', label: 'תמונה', icon: 'image' }, { id: 'video', label: 'וידאו', icon: 'video' },
  { id: 'pdf', label: 'מסמך', icon: 'pdf' }, { id: 'audio', label: 'הקלטה', icon: 'mic' },
  { id: 'gif', label: 'GIF', icon: 'image' }, { id: 'doc', label: 'Word', icon: 'doc' },
  { id: 'xls', label: 'גיליון', icon: 'sheet' }, { id: 'csv', label: 'CSV', icon: 'sheet' },
  { id: 'ppt', label: 'מצגת', icon: 'slides' }, { id: 'txt', label: 'טקסט', icon: 'txt' },
  { id: 'zip', label: 'ארכיון', icon: 'zip' }, { id: 'music', label: 'מוזיקה', icon: 'music' },
  { id: 'none', label: 'בלי קובץ', icon: 'msgmatch' },
];
export const ATT_BY: Record<string, AttKind> = Object.fromEntries(ATT_KINDS.map(k => [k.id, k]));

export interface Facet {
  id: string; label: string; icon: string; ui: 'people' | 'terms' | 'tiles' | 'range'; multi?: boolean;
  values: (r: MatchRec, terms?: string[]) => string[];
  label_for: (id: string) => string;
  sub_for?: (id: string) => string;
  color_for?: (id: string) => string;
  letter_for?: (id: string) => string;
  order?: string[];
}

/* every facet: values(rec) -> array of ids present on that record */
export const FACETS: Facet[] = [
  { id: 'sender', label: 'שולח', icon: 'user', ui: 'people',
    values: r => [r.msg.sender],
    label_for: id => (D.P[id] || ({} as any)).name || id,
    sub_for: id => (D.P[id] || ({} as any)).phone,
    color_for: id => (D.P[id] || ({} as any)).color },
  { id: 'chat', label: 'צ׳אט / קבוצה', icon: 'users', ui: 'people',
    values: r => [r.chat.id],
    label_for: id => { const c = D.chatById[id]; return c ? c.title : id; },
    sub_for: id => { const c = D.chatById[id]; return c ? (c.type === 'group' ? c.participants.length + ' משתתפים' : 'שיחה אישית') : ''; },
    letter_for: id => D.chatById[id]?.letter,
    color_for: id => D.chatById[id]?.color },
  { id: 'term', label: 'מילה שהתאימה', icon: 'search', ui: 'terms', multi: true,
    values: (r, terms) => hitTerms(r, terms || []),
    label_for: id => id },
  { id: 'attach', label: 'קובץ מצורף', icon: 'file', ui: 'tiles',
    values: r => [r.msg.attach ? r.msg.attach.kind : 'none'],
    label_for: id => (ATT_BY[id] || ({} as any)).label || id,
    order: ATT_KINDS.map(k => k.id) },
  { id: 'period', label: 'תקופה', icon: 'calendar', ui: 'range',
    values: r => [recDate(r)],
    label_for: id => fmtD(id) },
];
export const FACET_BY: Record<string, Facet> = Object.fromEntries(FACETS.map(f => [f.id, f]));
export const LIST_FACETS = FACETS.filter(f => f.ui !== 'range');

export interface Period { from: string; to: string; }
export interface CxFilters { sender: string[]; chat: string[]; term: string[]; attach: string[]; period: Period; [k: string]: any; }
export type CxModes = Record<string, 'or' | 'and'>;

export const emptyFilters = (): CxFilters => ({ sender: [], chat: [], term: [], attach: [], period: { from: '', to: '' } });
export const emptyModes = (): CxModes => ({ sender: 'or', chat: 'or', term: 'or', attach: 'or' });
export const periodActive = (p: Period | null | undefined) => !!(p && (p.from || p.to));
export const filtersActive = (f: CxFilters | null | undefined) =>
  LIST_FACETS.reduce((n, x) => n + ((f && f[x.id]) || []).length, 0) + (periodActive(f && f.period) ? 1 : 0);

function passOne(rec: MatchRec, fid: string, picked: string[], terms: string[]) {
  if (!picked || !picked.length) return true;
  return FACET_BY[fid].values(rec, terms).some(v => picked.includes(v));
}
function passPeriod(rec: MatchRec, p: Period) {
  if (!periodActive(p)) return true;
  const d = recDate(rec);
  if (p.from && d < p.from) return false;
  if (p.to && d > p.to) return false;
  return true;
}
function chatCovers(rows: MatchRec[], fid: string, picked: string[], terms: string[]) {
  const seen = new Set<string>();
  rows.forEach(r => FACET_BY[fid].values(r, terms).forEach(v => seen.add(v)));
  return picked.every(v => seen.has(v));
}

export function applyFacets(results: MatchRec[], filters: Partial<CxFilters> | null, modes: CxModes | null, terms: string[]): MatchRec[] {
  const f: CxFilters = { ...emptyFilters(), ...(filters || {}) };
  let out = results.filter(r => passPeriod(r, f.period) && LIST_FACETS.every(x => passOne(r, x.id, f[x.id], terms)));
  const andCats = LIST_FACETS.filter(x => (f[x.id] || []).length > 1 && (modes || {})[x.id] === 'and');
  if (andCats.length) {
    const byChat = new Map<string, MatchRec[]>();
    out.forEach(r => { if (!byChat.has(r.chat.id)) byChat.set(r.chat.id, []); byChat.get(r.chat.id)!.push(r); });
    const ok = new Set<string>();
    byChat.forEach((rows, id) => { if (andCats.every(c => chatCovers(rows, c.id, f[c.id], terms))) ok.add(id); });
    out = out.filter(r => ok.has(r.chat.id));
  }
  return out;
}

export interface FacetEntry { id: string; n: number; }
export interface FacetCounts { [cat: string]: any; period: { min: string; max: string; n: number; days: number }; }
/** counts for one category = results filtered by every OTHER category */
export function facetCounts(results: MatchRec[], filters: CxFilters, modes: CxModes, terms: string[]): FacetCounts {
  const f: CxFilters = { ...emptyFilters(), ...(filters || {}) };
  const out: any = {};
  LIST_FACETS.forEach(cat => {
    const base = applyFacets(results, { ...f, [cat.id]: [] }, modes, terms);
    const m = new Map<string, number>();
    base.forEach(r => cat.values(r, terms).forEach(v => m.set(v, (m.get(v) || 0) + 1)));
    const entries: FacetEntry[] = [...m.entries()].map(([id, n]) => ({ id, n }));
    if (cat.order) entries.sort((a, b) => cat.order!.indexOf(a.id) - cat.order!.indexOf(b.id));
    else entries.sort((a, b) => b.n - a.n);
    (f[cat.id] || []).forEach((id: string) => { if (!entries.some(e => e.id === id)) entries.push({ id, n: 0 }); });
    out[cat.id] = entries;
  });
  /* period: the span actually available, ignoring the period filter itself */
  const base = applyFacets(results, { ...f, period: { from: '', to: '' } }, modes, terms);
  const dates = [...new Set(base.map(recDate))].sort();
  out.period = { min: dates[0] || '', max: dates[dates.length - 1] || '', n: base.length, days: dates.length };
  return out;
}

export const CX_SORTS = [{ id: 'hits', label: 'הכי הרבה התאמות' }, { id: 'recent', label: 'התאמה אחרונה' }];

/** derived facet context shared by every filter layout (the prototype's useFacetCtx) */
export interface FacetCtx {
  filters: CxFilters; modes: CxModes; counts: FacetCounts; nShown: number; nActive: number; cats: Facet[];
  per: Period; pc: FacetCounts['period'];
}
export function facetCtx(results: MatchRec[], cxFilters: CxFilters, cxModes: CxModes, terms: string[]): FacetCtx {
  const filters = { ...emptyFilters(), ...(cxFilters || {}) };
  const modes = cxModes || emptyModes();
  const counts = facetCounts(results, filters, modes, terms);
  const nShown = applyFacets(results, filters, modes, terms).length;
  const nActive = filtersActive(filters);
  const cats = LIST_FACETS.filter(c => (counts[c.id] || []).length > 1 || (filters[c.id] || []).length);
  return { filters, modes, counts, nShown, nActive, cats, per: filters.period, pc: counts.period };
}
export function presetPeriod(n: number): Period {
  const t = new Date(corpusToday() + 'T00:00:00Z'); const to = dISO(t);
  t.setUTCDate(t.getUTCDate() - (n - 1));
  return { from: dISO(t), to };
}
