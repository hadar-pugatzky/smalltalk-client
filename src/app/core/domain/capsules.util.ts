import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { Capsule } from '../types/capsules.types';
import { CAP_PREFIX } from '../consts/capsules.consts';

/**
 * Capsules (כמוסות) — named OR-sets of words, served by a separate API.
 * `search(q)` goes to the server (cached per query); `get/hit/hitWords` are
 * synchronous over the full list loaded at startup.
 */
export const isCapTok = (w: any): boolean => typeof w === 'string' && w.startsWith(CAP_PREFIX);
export const capTokId = (w: string): string => w.slice(CAP_PREFIX.length);

const norm = (s: string) =>
  String(s || '')
    .replace(/[_\s]+/g, ' ')
    .trim()
    .toLowerCase();

let http: HttpClient | null = null;
let caps: Capsule[] = [];
let byId: Record<string, Capsule> = {};
let byNameIdx: Record<string, Capsule> = {};
const cache = new Map<string, Capsule[]>();

const index = (list: { id: string; name: string; words: string[] }[]) => {
  caps = list.map((c) => ({ ...c, lower: c.words.map((w) => w.toLowerCase()) }));
  byId = Object.fromEntries(caps.map((c) => [c.id, c]));
  byNameIdx = Object.fromEntries(caps.map((c) => [norm(c.name), c]));
};

export const Caps = {
  get all() {
    return caps;
  },
  async init(client: HttpClient) {
    http = client;
    index(await firstValueFrom(client.get<any[]>('/api/capsules')));
  },
  get: (id: string): Capsule | null => byId[id] || null,
  byName: (n: string): Capsule | null => byNameIdx[norm(n)] || null,
  tokenName: (c: { name: string }) => c.name.replace(/\s+/g, '_'),
  searchSync(q: string): Capsule[] {
    const s = norm(q);
    if (!s) return caps.slice();
    const a: Capsule[] = [],
      b: Capsule[] = [];
    caps.forEach((c) => {
      const n = norm(c.name);
      if (n.startsWith(s) || n.split(' ').some((p) => p.startsWith(s))) a.push(c);
      else if (n.includes(s)) b.push(c);
    });
    return [...a, ...b];
  },
  async search(q: string): Promise<Capsule[]> {
    const k = norm(q);
    if (cache.has(k)) return cache.get(k)!;
    const r = http
      ? (await firstValueFrom(http.get<any[]>('/api/capsules', { params: { q } })))
          .map((c) => byId[c.id])
          .filter(Boolean)
      : Caps.searchSync(q);
    cache.set(k, r);
    return r;
  },
  cached: (q: string) => cache.get(norm(q)),
  hit(id: string, hay: string): boolean {
    const c = byId[id];
    if (!c) return false;
    const h = (hay || '').toLowerCase();
    return c.lower.some((w) => h.includes(w));
  },
  hitWords(id: string, hay: string): string[] {
    const c = byId[id];
    if (!c) return [];
    const h = (hay || '').toLowerCase();
    return c.words.filter((w, i) => h.includes(c.lower[i]));
  },
};
