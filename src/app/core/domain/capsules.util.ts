import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { Capsule } from '../types/capsules.types';
import { CAPSULE_PREFIX } from '../consts/capsules.consts';

/**
 * Capsules (כמוסות) — named OR-sets of words, served by a separate API.
 * `search(q)` goes to the server (cached per query); `get/hit/hitWords` are
 * synchronous over the full list loaded at startup.
 */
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
  byNameIdx: Record<string, Capsule>;
} = { http: null, caps: [], byId: {}, byNameIdx: {} };
const cache = new Map<string, Capsule[]>();

const index = (list: { id: string; name: string; words: string[] }[]) => {
  state.caps = list.map((capsule) => ({ ...capsule, lower: capsule.words.map((word) => word.toLowerCase()) }));
  state.byId = Object.fromEntries(state.caps.map((capsule) => [capsule.id, capsule]));
  state.byNameIdx = Object.fromEntries(state.caps.map((capsule) => [norm(capsule.name), capsule]));
};

export const Capsules = {
  get all() {
    return state.caps;
  },
  async init(client: HttpClient) {
    state.http = client;
    index(await firstValueFrom(client.get<any[]>('/api/capsules')));
  },
  get: (id: string): Capsule | null => state.byId[id] || null,
  byName: (name: string): Capsule | null => state.byNameIdx[norm(name)] || null,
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
  async search(query: string): Promise<Capsule[]> {
    const key = norm(query);
    if (cache.has(key)) {
      return cache.get(key)!;
    }
    const capsules = state.http
      ? (await firstValueFrom(state.http.get<any[]>('/api/capsules', { params: { q: query } })))
          .map((item) => state.byId[item.id])
          .filter(Boolean)
      : Capsules.searchSync(query);
    cache.set(key, capsules);
    return capsules;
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
