import { MatchRec } from './query.types';

export type AttKind = { id: string; label: string; icon: string };

export type Facet = {
  id: string;
  label: string;
  icon: string;
  ui: 'people' | 'terms' | 'tiles' | 'range';
  multi?: boolean;
  values: (r: MatchRec, terms?: string[]) => string[];
  label_for: (id: string) => string;
  sub_for?: (id: string) => string;
  color_for?: (id: string) => string;
  letter_for?: (id: string) => string;
  order?: string[];
};

export type Period = { from: string; to: string };

export type CxFilters = {
  sender: string[];
  chat: string[];
  term: string[];
  attach: string[];
  period: Period;
  [k: string]: any;
};

export type CxModes = Record<string, 'or' | 'and'>;

export type FacetEntry = { id: string; n: number };

export type FacetCounts = { [cat: string]: any; period: { min: string; max: string; n: number; days: number } };

/** derived facet context shared by every filter layout (the prototype's useFacetCtx) */
export type FacetCtx = {
  filters: CxFilters;
  modes: CxModes;
  counts: FacetCounts;
  nShown: number;
  nActive: number;
  cats: Facet[];
  per: Period;
  pc: FacetCounts['period'];
};
