import { signal } from '@angular/core';
import { isAbort } from './cx.api';
import { CxApi, CxStagedState } from '../types/cx.types';
import { MatchRec, RanQuery } from '../types/query.types';

/** keeps loaded pages across remounts (opening a chat must not re-search) */
const snaps = new WeakMap<RanQuery, Map<string, CxStagedState>>();
const snapKey = (f: any, m: any, s: string) => JSON.stringify([f, m, s || 'hits']);

/**
 * List-side driver for the staged search: stage-1 page → stage-2 for that page;
 * scrolling asks for the next page. (The prototype's `useCxStaged` hook.)
 */
export class CxStaged {
  public readonly $s = signal<CxStagedState>({ phase: 's1', items: [], rows: {}, next: null, more: false });
  private _ctl: AbortController | null = null;
  private _live: { ran: RanQuery; filters: any; modes: any; sort: string } | null = null;
  private _key = '';

  constructor(private _api: CxApi) {}

  private _save(v: CxStagedState) {
    this.$s.set(v);
    if (!this._live?.ran) {
      return;
    }
    const m = snaps.get(this._live.ran) || new Map();
    snaps.set(this._live.ran, m);
    m.set(this._key, v);
  }
  private _patch(f: (p: CxStagedState) => CxStagedState) {
    this._save(f(this.$s()));
  }

  /** (re)bind to a query + filters; restores a finished snapshot when one exists */
  public bind(ran: RanQuery | null, filters: any, modes: any, sort: string): void {
    const key = snapKey(filters, modes, sort);
    if (this._live && this._live.ran === ran && this._key === key) {
      this._live = { ran, filters, modes, sort };
      return;
    }
    this._live = { ran, filters, modes, sort };
    this._key = key;
    if (!ran) {
      return;
    }
    const m = snaps.get(ran),
      v = m && m.get(key);
    if (v && v.phase === 'ready' && !v.more && Object.values(v.rows).length >= v.items.length) {
      this._ctl?.abort();
      this._ctl = new AbortController();
      this.$s.set(v);
    } else {
      this.start();
    }
  }
  public destroy(): void {
    this._ctl?.abort();
  }

  private async _fill(ids: string[], signal: AbortSignal) {
    try {
      const rows = await this._api.stage2({ ...this._live!, chatIds: ids, signal });
      this._patch((p) => ({ ...p, rows: { ...p.rows, ...rows } }));
    } catch (e) {
      if (!isAbort(e)) {
        this._patch((p) => {
          const r = { ...p.rows };
          ids.forEach((id) => {
            r[id] = { err: true };
          });
          return { ...p, rows: r };
        });
      }
    }
  }
  private async _page(cursor: number, signal: AbortSignal) {
    try {
      const r = await this._api.stage1({ ...this._live!, cursor, signal });
      this._patch((p) => ({
        ...p,
        phase: 'ready',
        more: false,
        next: r.next,
        items: cursor ? p.items.concat(r.items) : r.items,
        ...(cursor ? {} : { total: r.total, chats: r.chats, before: r.before }),
      }));
      if (r.items.length) {
        this._fill(
          r.items.map((x) => x.chatId),
          signal,
        );
      }
    } catch (e) {
      if (isAbort(e)) {
        return;
      }
      this._patch((p) => ({ ...p, phase: cursor ? p.phase : 'error', more: false }));
    }
  }
  public start = (): void => {
    this._ctl?.abort();
    const c = (this._ctl = new AbortController());
    this._save({ phase: 's1', items: [], rows: {}, next: null, more: false });
    this._page(0, c.signal);
  };
  public loadMore = (): void => {
    const s = this.$s();
    if (s.phase !== 'ready' || s.more || s.next == null) {
      return;
    }
    this._patch((p) => ({ ...p, more: true }));
    this._page(s.next, this._ctl!.signal);
  };
  public cancel = (): void => {
    this._ctl?.abort();
    this._ctl = new AbortController();
    this._patch((p) => {
      if (p.phase === 's1') {
        return { ...p, phase: 'cancelled' };
      }
      const rows = { ...p.rows };
      p.items.forEach((x) => {
        if (!rows[x.chatId]) {
          rows[x.chatId] = { err: true };
        }
      });
      return { ...p, rows, more: false, next: null, stopped: true };
    });
  };
  public retryRow = (id: string): void => {
    this._patch((p) => {
      const r = { ...p.rows };
      delete r[id];
      return { ...p, rows: r };
    });
    this._fill([id], this._ctl!.signal);
  };
}

/** chat-side stage 3: the matches inside one chat (the prototype's `useCxMatches`) */
export class CxMatches {
  public readonly $s = signal<{ rows: MatchRec[]; loading: boolean; key: number }>({
    rows: [],
    loading: false,
    key: 0,
  });
  private _ctl: AbortController | null = null;
  private _last: any[] = [];
  constructor(private _api: CxApi) {}
  public bind(ran: RanQuery | null, filters: any, modes: any, chatId: string): void {
    const sig = [ran, filters, modes, chatId];
    if (sig.every((v, i) => v === this._last[i])) {
      return;
    }
    this._last = sig;
    this._ctl?.abort();
    if (!ran) {
      this.$s.update((p) => ({ rows: [], loading: false, key: p.key + 1 }));
      return;
    }
    const c = (this._ctl = new AbortController());
    this.$s.update((p) => ({ rows: [], loading: true, key: p.key }));
    this._api
      .stage3({ ran, filters, modes, chatId, signal: c.signal })
      .then((rows) => this.$s.update((p) => ({ rows, loading: false, key: p.key + 1 })))
      .catch((e) => {
        if (!isAbort(e)) {
          this.$s.update((p) => ({ rows: [], loading: false, key: p.key + 1 }));
        }
      });
  }
  public destroy(): void {
    this._ctl?.abort();
  }
}
