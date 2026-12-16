import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { BaseCapsuleDto, Capsule, CapsuleBulkResultDto, CapsuleWithTermsDto } from '../types/capsules.types';
import { CAPSULE_PAGE_SIZE, CAPSULE_PREFIX, CAPSULE_SEARCH_LIMIT } from '../consts/capsules.consts';
import { API_BASE } from '@core/consts/app.consts';

/**
 * Capsules (כמוסות) — named OR-sets of words, owned by Vectavor and passed through by the server
 * (`/api/v1/capsule`). Listing and search return capsules without terms, so their terms come from `capsule/bulk`.
 * `init()` loads the whole list with terms at startup; `search(q)` goes to the server (cached per query) and adds
 * any capsule it did not know; `get/hit/hitWords` are synchronous over what is loaded.
 */
const CAPSULE_API = `${API_BASE}/capsule`;
export const isCapsuleToken = (word: any): boolean => typeof word === 'string' && word.startsWith(CAPSULE_PREFIX);
export const capsuleTokenId = (word: string): string => word.slice(CAPSULE_PREFIX.length);

const norm = (text: string) =>
  String(text || '')
    .replace(/[_\s]+/g, ' ')
    .trim()
    .toLowerCase();

/* capsule index, filled by init() */
const state: {
  http: HttpClient | null;
  caps: Capsule[];
  byId: Record<string, Capsule>;
  byNameIndex: Record<string, Capsule>;
} = { http: null, caps: [], byId: {}, byNameIndex: {} };
const cache = new Map<string, Capsule[]>();

const toCapsule = (dto: CapsuleWithTermsDto): Capsule => ({
  id: dto.originId,
  name: dto.name,
  words: dto.terms,
  lower: dto.terms.map((term) => term.toLowerCase()),
});

/** adds capsules not loaded yet, keeping the order they arrive in */
const add = (list: CapsuleWithTermsDto[]) => {
  const added = list.filter((dto) => !state.byId[dto.originId]).map(toCapsule);
  state.caps = [...state.caps, ...added];
  added.forEach((capsule) => {
    state.byId[capsule.id] = capsule;
    state.byNameIndex[norm(capsule.name)] = capsule;
  });
};

/** every capsule (no terms), page by page until a short page */
const listAll = async (http: HttpClient, skip = 0): Promise<BaseCapsuleDto[]> => {
  const page = await firstValueFrom(
    http.get<BaseCapsuleDto[]>(CAPSULE_API, { params: { skip, limit: CAPSULE_PAGE_SIZE } }),
  );
  return page.length < CAPSULE_PAGE_SIZE ? page : [...page, ...(await listAll(http, skip + CAPSULE_PAGE_SIZE))];
};

/** loads the terms of the capsules not loaded yet */
const loadTerms = async (http: HttpClient, ids: string[]): Promise<void> => {
  const missingIds = ids.filter((id) => !state.byId[id]);
  if (!missingIds.length) {
    return;
  }
  const result = await firstValueFrom(http.post<CapsuleBulkResultDto>(`${CAPSULE_API}/bulk`, { ids: missingIds }));
  add(result.capsules);
};

export const Capsules = {
  get all() {
    return state.caps;
  },
  /** Loads every capsule with its terms. On failure the app starts without capsules (logged, not thrown). */
  async init(http: HttpClient): Promise<void> {
    state.http = http;
    try {
      await loadTerms(
        http,
        (await listAll(http)).map((capsule) => capsule.originId),
      );
    } catch (error) {
      console.error('Capsules could not be loaded; starting without them', error);
    }
  },
  get: (id: string): Capsule | null => state.byId[id] || null,
  byName: (name: string): Capsule | null => state.byNameIndex[norm(name)] || null,
  tokenName: (capsule: { name: string }) => capsule.name.replace(/\s+/g, '_'),
  searchSync(query: string): Capsule[] {
    const normalized = norm(query);
    if (!normalized) {
      return state.caps.slice();
    }
    const prefixMatches: Capsule[] = [],
      wordMatches: Capsule[] = [];
    state.caps.forEach((capsule) => {
      const normalizedName = norm(capsule.name);
      if (
        normalizedName.startsWith(normalized) ||
        normalizedName.split(' ').some((part) => part.startsWith(normalized))
      ) {
        prefixMatches.push(capsule);
      } else if (normalizedName.includes(normalized)) {
        wordMatches.push(capsule);
      }
    });
    return [...prefixMatches, ...wordMatches];
  },
  /** Name search on the server; results it did not know get their terms first. A failed search is not cached. */
  async search(query: string): Promise<Capsule[]> {
    const key = norm(query);
    if (cache.has(key)) {
      return cache.get(key)!;
    }
    const http = state.http;
    if (!http) {
      return Capsules.searchSync(query);
    }
    try {
      const found = await firstValueFrom(
        http.get<BaseCapsuleDto[]>(CAPSULE_API, { params: { searchQuery: query, limit: CAPSULE_SEARCH_LIMIT } }),
      );
      await loadTerms(
        http,
        found.map((capsule) => capsule.originId),
      );
      const capsules = found.map((capsule) => state.byId[capsule.originId]).filter(Boolean);
      cache.set(key, capsules);
      return capsules;
    } catch (error) {
      console.error('Capsule search failed', error);
      return [];
    }
  },
  cached: (query: string) => cache.get(norm(query)),
  hit(id: string, rawHaystack: string): boolean {
    const capsule = state.byId[id];
    if (!capsule) {
      return false;
    }
    const haystack = (rawHaystack || '').toLowerCase();
    return capsule.lower.some((word) => haystack.includes(word));
  },
  hitWords(id: string, rawHaystack: string): string[] {
    const capsule = state.byId[id];
    if (!capsule) {
      return [];
    }
    const haystack = (rawHaystack || '').toLowerCase();
    return capsule.words.filter((word, index) => haystack.includes(capsule.lower[index]));
  },
};
