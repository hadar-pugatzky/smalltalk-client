import { signal } from '@angular/core';
import { isAbort } from './cx.api';
import { CxApi } from './cx.types';
import { MatchRec, RanQuery } from '../domain/query.types';
import { CxStagedState } from './cx-staged.types';

/** keeps loaded pages across remounts (opening a chat must not re-search) */
const snaps = new WeakMap<RanQuery, Map<string, CxStagedState>>();
const snapKey = (f: any, m: any, s: string) => JSON.stringify([f, m, s || 'hits']);

/**
 * List-side driver for the staged search: stage-1 page → stage-2 for that page;
 * scrolling asks for the next page. (The prototype's `useCxStaged` hook.)
 */
export class CxStaged {
  readonly s = signal<CxStagedState>({ phase: 's1', items: [], rows: {}, next: null, more: false });
  private ctl: AbortController | null = null;
  private live: { ran: RanQuery; filters: any; modes: any; sort: string } | null = null;
  private key = '';

  constructor(private api: CxApi) {}

  private save(v: CxStagedState) {
    this.s.set(v);
    if (!this.live?.ran) return;
    let m = snaps.get(this.live.ran);
    if (!m) snaps.set(this.live.ran, (m = new Map()));
    m.set(this.key, v);
  }
  private patch(f: (p: CxStagedState) => CxStagedState) {
    this.save(f(this.s()));
  }

  /** (re)bind to a query + filters; restores a finished snapshot when one exists */
  bind(ran: RanQuery | null, filters: any, modes: any, sort: string): void {
    const key = snapKey(filters, modes, sort);
    if (this.live && this.live.ran === ran && this.key === key) {
      this.live = { ran, filters, modes, sort };
      return;
    }
    this.live = { ran, filters, modes, sort };
    this.key = key;
    if (!ran) return;
    const m = snaps.get(ran),
      v = m && m.get(key);
    if (v && v.phase === 'ready' && !v.more && Object.values(v.rows).length >= v.items.length) {
      this.ctl?.abort();
      this.ctl = new AbortController();
      this.s.set(v);
    } else this.start();
  }
  destroy(): void {
    this.ctl?.abort();
  }

  private async fill(ids: string[], signal: AbortSignal) {
    try {
      const rows = await this.api.stage2({ ...this.live!, chatIds: ids, signal });
      this.patch((p) => ({ ...p, rows: { ...p.rows, ...rows } }));
    } catch (e) {
      if (!isAbort(e))
        this.patch((p) => {
          const r = { ...p.rows };
          ids.forEach((id) => {
            r[id] = { err: true };
          });
          return { ...p, rows: r };
        });
    }
  }
  private async page(cursor: number, signal: AbortSignal) {
    try {
      const r = await this.api.stage1({ ...this.live!, cursor, signal });
      this.patch((p) => ({
        ...p,
        phase: 'ready',
        more: false,
        next: r.next,
        items: cursor ? p.items.concat(r.items) : r.items,
        ...(cursor ? {} : { total: r.total, chats: r.chats, before: r.before }),
      }));
      if (r.items.length)
        this.fill(
          r.items.map((x) => x.chatId),
          signal,
        );
    } catch (e) {
      if (isAbort(e)) return;
      this.patch((p) => ({ ...p, phase: cursor ? p.phase : 'error', more: false }));
    }
  }
  start = (): void => {
    this.ctl?.abort();
    const c = (this.ctl = new AbortController());
    this.save({ phase: 's1', items: [], rows: {}, next: null, more: false });
    this.page(0, c.signal);
  };
  loadMore = (): void => {
    const s = this.s();
    if (s.phase !== 'ready' || s.more || s.next == null) return;
    this.patch((p) => ({ ...p, more: true }));
    this.page(s.next, this.ctl!.signal);
  };
  cancel = (): void => {
    this.ctl?.abort();
    this.ctl = new AbortController();
    this.patch((p) => {
      if (p.phase === 's1') return { ...p, phase: 'cancelled' };
      const rows = { ...p.rows };
      p.items.forEach((x) => {
        if (!rows[x.chatId]) rows[x.chatId] = { err: true };
      });
      return { ...p, rows, more: false, next: null, stopped: true };
    });
  };
  retryRow = (id: string): void => {
    this.patch((p) => {
      const r = { ...p.rows };
      delete r[id];
      return { ...p, rows: r };
    });
    this.fill([id], this.ctl!.signal);
  };
}

/** chat-side stage 3: the matches inside one chat (the prototype's `useCxMatches`) */
export class CxMatches {
  readonly s = signal<{ rows: MatchRec[]; loading: boolean; key: number }>({ rows: [], loading: false, key: 0 });
  private ctl: AbortController | null = null;
  private last: any[] = [];
  constructor(private api: CxApi) {}
  bind(ran: RanQuery | null, filters: any, modes: any, chatId: string): void {
    const sig = [ran, filters, modes, chatId];
    if (sig.every((v, i) => v === this.last[i])) return;
    this.last = sig;
    this.ctl?.abort();
    if (!ran) {
      this.s.update((p) => ({ rows: [], loading: false, key: p.key + 1 }));
      return;
    }
    const c = (this.ctl = new AbortController());
    this.s.update((p) => ({ rows: [], loading: true, key: p.key }));
    this.api
      .stage3({ ran, filters, modes, chatId, signal: c.signal })
      .then((rows) => this.s.update((p) => ({ rows, loading: false, key: p.key + 1 })))
      .catch((e) => {
        if (!isAbort(e)) this.s.update((p) => ({ rows: [], loading: false, key: p.key + 1 }));
      });
  }
  destroy(): void {
    this.ctl?.abort();
  }
}
