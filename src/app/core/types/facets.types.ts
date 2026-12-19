import { MatchRecord } from './query.types';

export type AttachmentKind = { id: string; label: string; icon: string };

export type Facet = {
  id: string;
  label: string;
  icon: string;
  ui: 'people' | 'terms' | 'tiles' | 'range';
  multi?: boolean;
  values: (matchRecord: MatchRecord, terms?: string[]) => string[];
  labelFor: (id: string) => string;
  subtitleFor?: (id: string) => string;
  colorFor?: (id: string) => string;
  letterFor?: (id: string) => string;
  order?: string[];
};

export type Period = { from: string; to: string };

export type ComplexSearchFilters = {
  sender: string[];
  chat: string[];
  term: string[];
  attach: string[];
  period: Period;
  [key: string]: any;
};

export type ComplexSearchModes = Record<string, 'or' | 'and'>;

export type FacetEntry = { id: string; count: number };

export type FacetCounts = {
  [category: string]: any;
  period: { min: string; max: string; count: number; days: number };
};

/** derived facet context shared by every filter layout (the prototype's useFacetCtx) */
export type FacetContext = {
  filters: ComplexSearchFilters;
  modes: ComplexSearchModes;
  counts: FacetCounts;
  shownCount: number;
  activeCount: number;
  categories: Facet[];
  period: Period;
  periodCounts: FacetCounts['period'];
};
