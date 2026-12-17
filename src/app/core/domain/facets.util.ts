import { corpus } from '../data/corpus.db';
import { knownPeople, knownPerson } from './people-lookup.util';
import { hitTerms } from './query.engine';
import { MatchRecord } from '../types/query.types';
import { ATTACHMENT_KINDS, WEEKDAY_INDEX } from '../consts/facets.consts';
import {
  AttachmentKind,
  ComplexSearchFilters,
  ComplexSearchModes,
  Facet,
  FacetCounts,
  FacetContext,
  FacetEntry,
  Period,
} from '../types/facets.types';

/* ============================================================
   Post-search facets — filter categories over complex-search results
   ============================================================ */

export const corpusToday = () => corpus.today || '2024-09-12';
export const dateToIso = (date: Date) => date.toISOString().slice(0, 10);
export function dayDate(label: string): string {
  const date = new Date(corpusToday() + 'T00:00:00Z');
  if (label === 'היום') {
    return dateToIso(date);
  }
  if (label === 'אתמול') {
    date.setUTCDate(date.getUTCDate() - 1);
    return dateToIso(date);
  }
  const match = /^(\d{2})\.(\d{2})\.(\d{4})$/.exec(label || '');
  if (match) {
    return `${match[3]}-${match[2]}-${match[1]}`;
  }
  const weekday = WEEKDAY_INDEX[label];
  if (weekday === undefined) {
    return dateToIso(date);
  }
  /* the same weekday as today means a week back, not today */
  const back = (date.getUTCDay() - weekday + 7) % 7 || 7;
  date.setUTCDate(date.getUTCDate() - back);
  return dateToIso(date);
}
export const formatDate = (iso: string) => {
  if (!iso) {
    return '';
  }
  const [year, month, day] = iso.split('-');
  return `${day}.${month}.${year.slice(2)}`;
};
export const recordDate = (matchRecord: MatchRecord) => matchRecord.day.iso || dayDate(matchRecord.day.date);
export const ATTACHMENT_BY: Record<string, AttachmentKind> = Object.fromEntries(
  ATTACHMENT_KINDS.map((attachmentKind) => [attachmentKind.id, attachmentKind]),
);

/* every facet: values(rec) -> array of ids present on that record */
export const FACETS: Facet[] = [
  {
    id: 'sender',
    label: 'שולח',
    icon: 'user',
    ui: 'people',
    values: (matchRecord) => [matchRecord.message.sender],
    labelFor: (id) => (knownPerson(id) || ({} as any)).name || id,
    subtitleFor: (id) => (knownPerson(id) || ({} as any)).phone,
    colorFor: (id) => (knownPerson(id) || ({} as any)).color,
  },
  {
    id: 'chat',
    label: 'צ׳אט / קבוצה',
    icon: 'users',
    ui: 'people',
    values: (matchRecord) => [matchRecord.chat.id],
    labelFor: (id) => {
      const chat = corpus.chatById[id];
      return chat ? chat.title : id;
    },
    subtitleFor: (id) => {
      const chat = corpus.chatById[id];
      return chat ? (chat.type === 'group' ? chat.participants.length + ' משתתפים' : 'שיחה אישית') : '';
    },
    letterFor: (id) => corpus.chatById[id]?.letter,
    colorFor: (id) => corpus.chatById[id]?.color,
  },
  {
    id: 'term',
    label: 'מילה שהתאימה',
    icon: 'search',
    ui: 'terms',
    multi: true,
    values: (matchRecord, terms) => hitTerms(matchRecord, terms || []),
    labelFor: (id) => id,
  },
  {
    id: 'attach',
    label: 'קובץ מצורף',
    icon: 'file',
    ui: 'tiles',
    values: (matchRecord) => [matchRecord.message.attach ? matchRecord.message.attach.kind : 'none'],
    labelFor: (id) => (ATTACHMENT_BY[id] || ({} as any)).label || id,
    order: ATTACHMENT_KINDS.map((attachmentKind) => attachmentKind.id),
  },
  {
    id: 'period',
    label: 'תקופה',
    icon: 'calendar',
    ui: 'range',
    values: (matchRecord) => [recordDate(matchRecord)],
    labelFor: (id) => formatDate(id),
  },
];
export const FACET_BY: Record<string, Facet> = Object.fromEntries(FACETS.map((facet) => [facet.id, facet]));
export const LIST_FACETS = FACETS.filter((facet) => facet.ui !== 'range');

export const emptyFilters = (): ComplexSearchFilters => ({
  sender: [],
  chat: [],
  term: [],
  attach: [],
  period: { from: '', to: '' },
});
export const emptyModes = (): ComplexSearchModes => ({ sender: 'or', chat: 'or', term: 'or', attach: 'or' });
export const periodActive = (period: Period | null | undefined) => !!(period && (period.from || period.to));
export const filtersActive = (filters: ComplexSearchFilters | null | undefined) =>
  LIST_FACETS.reduce((total, facet) => total + ((filters && filters[facet.id]) || []).length, 0) +
  (periodActive(filters && filters.period) ? 1 : 0);

function passOne(matchRecord: MatchRecord, facetId: string, picked: string[], terms: string[]) {
  if (!picked || !picked.length) {
    return true;
  }
  return FACET_BY[facetId].values(matchRecord, terms).some((value) => picked.includes(value));
}
function passPeriod(matchRecord: MatchRecord, period: Period) {
  if (!periodActive(period)) {
    return true;
  }
  const date = recordDate(matchRecord);
  if (period.from && date < period.from) {
    return false;
  }
  if (period.to && date > period.to) {
    return false;
  }
  return true;
}
function chatCovers(rows: MatchRecord[], facetId: string, picked: string[], terms: string[]) {
  const seen = new Set<string>();
  rows.forEach((matchRecord) => FACET_BY[facetId].values(matchRecord, terms).forEach((value) => seen.add(value)));
  return picked.every((value) => seen.has(value));
}

export function applyFacets(
  results: MatchRecord[],
  filters: Partial<ComplexSearchFilters> | null,
  modes: ComplexSearchModes | null,
  terms: string[],
): MatchRecord[] {
  const allFilters: ComplexSearchFilters = { ...emptyFilters(), ...(filters || {}) };
  const out = results.filter(
    (matchRecord) =>
      passPeriod(matchRecord, allFilters.period) &&
      LIST_FACETS.every((facet) => passOne(matchRecord, facet.id, allFilters[facet.id], terms)),
  );
  const andCategories = LIST_FACETS.filter(
    (facet) => (allFilters[facet.id] || []).length > 1 && (modes || {})[facet.id] === 'and',
  );
  if (andCategories.length) {
    const byChat = new Map<string, MatchRecord[]>();
    out.forEach((matchRecord) => {
      if (!byChat.has(matchRecord.chat.id)) {
        byChat.set(matchRecord.chat.id, []);
      }
      byChat.get(matchRecord.chat.id)!.push(matchRecord);
    });
    const allowed = new Set<string>();
    byChat.forEach((rows, id) => {
      if (andCategories.every((facet) => chatCovers(rows, facet.id, allFilters[facet.id], terms))) {
        allowed.add(id);
      }
    });
    return out.filter((matchRecord) => allowed.has(matchRecord.chat.id));
  }
  return out;
}
/** counts for one category = results filtered by every OTHER category */
export function facetCounts(
  results: MatchRecord[],
  filters: ComplexSearchFilters,
  modes: ComplexSearchModes,
  terms: string[],
): FacetCounts {
  const allFilters: ComplexSearchFilters = { ...emptyFilters(), ...(filters || {}) };
  const out: any = {};
  LIST_FACETS.forEach((category) => {
    const base = applyFacets(results, { ...allFilters, [category.id]: [] }, modes, terms);
    const counts = new Map<string, number>();
    base.forEach((matchRecord) =>
      category.values(matchRecord, terms).forEach((value) => counts.set(value, (counts.get(value) || 0) + 1)),
    );
    const entries: FacetEntry[] = [...counts.entries()].map(([id, count]) => ({ id, count }));
    if (category.order) {
      entries.sort(
        (firstFacetEntry, secondFacetEntry) =>
          category.order!.indexOf(firstFacetEntry.id) - category.order!.indexOf(secondFacetEntry.id),
      );
    } else {
      entries.sort((firstFacetEntry, secondFacetEntry) => secondFacetEntry.count - firstFacetEntry.count);
    }
    (allFilters[category.id] || []).forEach((id: string) => {
      if (!entries.some((facetEntry) => facetEntry.id === id)) {
        entries.push({ id, count: 0 });
      }
    });
    out[category.id] = entries;
  });
  /* period: the span actually available, ignoring the period filter itself */
  const base = applyFacets(results, { ...allFilters, period: { from: '', to: '' } }, modes, terms);
  const dates = [...new Set(base.map(recordDate))].sort();
  out.period = { min: dates[0] || '', max: dates[dates.length - 1] || '', count: base.length, days: dates.length };
  return out;
}
export function facetContext(
  results: MatchRecord[],
  complexSearchFilters: ComplexSearchFilters,
  complexSearchModes: ComplexSearchModes,
  terms: string[],
): FacetContext {
  const filters = { ...emptyFilters(), ...(complexSearchFilters || {}) };
  const modes = complexSearchModes || emptyModes();
  const counts = facetCounts(results, filters, modes, terms);
  const shownCount = applyFacets(results, filters, modes, terms).length;
  const activeCount = filtersActive(filters);
  const categories = LIST_FACETS.filter(
    (facet) => (counts[facet.id] || []).length > 1 || (filters[facet.id] || []).length,
  );
  return {
    filters,
    modes,
    counts,
    shownCount: shownCount,
    activeCount: activeCount,
    categories: categories,
    period: filters.period,
    periodCounts: counts.period,
  };
}
export function presetPeriod(days: number): Period {
  const date = new Date(corpusToday() + 'T00:00:00Z');
  const to = dateToIso(date);
  date.setUTCDate(date.getUTCDate() - (days - 1));
  return { from: dateToIso(date), to };
}
