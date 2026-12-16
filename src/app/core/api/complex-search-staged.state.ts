import { signal } from '@angular/core';
import { isAbort } from './complex-search.api';
import { ComplexSearchApi, ComplexSearchStagedState } from '../types/complex-search.types';
import { MatchRecord, RanQuery } from '../types/query.types';

/** keeps loaded pages across remounts (opening a chat must not re-search) */
const snaps = new WeakMap<RanQuery, Map<string, ComplexSearchStagedState>>();
const snapKey = (filters: any, modes: any, sort: string) => JSON.stringify([filters, modes, sort || 'hits']);

/**
 * List-side driver for the staged search: stage-1 page → stage-2 for that page;
 * scrolling asks for the next page. (The prototype's `useComplexSearchStaged` hook.)
 */
export class ComplexSearchStaged {
  public readonly $state = signal<ComplexSearchStagedState>({
    phase: 's1',
    items: [],
    rows: {},
    next: null,
    more: false,
  });
  private _control: AbortController | null = null;
  private _live: { ranQuery: RanQuery; filters: any; modes: any; sort: string } | null = null;
  private _key = '';

  constructor(private _api: ComplexSearchApi) {}

  private _save(stagedState: ComplexSearchStagedState) {
    this.$state.set(stagedState);
    if (!this._live?.ranQuery) {
      return;
    }
    const snapshots = snaps.get(this._live.ranQuery) || new Map();
    snaps.set(this._live.ranQuery, snapshots);
    snapshots.set(this._key, stagedState);
  }
  private _patch(update: (stagedState: ComplexSearchStagedState) => ComplexSearchStagedState) {
    this._save(update(this.$state()));
  }

  /** (re)bind to a query + filters; restores a finished snapshot when one exists */
  public bind(ranQuery: RanQuery | null, filters: any, modes: any, sort: string): void {
    const key = snapKey(filters, modes, sort);
    if (this._live && this._live.ranQuery === ranQuery && this._key === key) {
      this._live = { ranQuery: ranQuery, filters, modes, sort };
      return;
    }
    this._live = { ranQuery: ranQuery, filters, modes, sort };
    this._key = key;
    if (!ranQuery) {
      return;
    }
    const snapshots = snaps.get(ranQuery),
      stagedState = snapshots && snapshots.get(key);
    if (
      stagedState &&
      stagedState.phase === 'ready' &&
      !stagedState.more &&
      Object.values(stagedState.rows).length >= stagedState.items.length
    ) {
      this._control?.abort();
      this._control = new AbortController();
      this.$state.set(stagedState);
    } else {
      this.start();
    }
  }
  public destroy(): void {
    this._control?.abort();
  }

  private async _fill(ids: string[], signal: AbortSignal) {
    try {
      const rows = await this._api.stage2({ ...this._live!, chatIds: ids, signal });
      this._patch((stagedState) => ({ ...stagedState, rows: { ...stagedState.rows, ...rows } }));
    } catch (error) {
      if (!isAbort(error)) {
        this._patch((stagedState) => {
          const rows = { ...stagedState.rows };
          ids.forEach((id) => {
            rows[id] = { isError: true };
          });
          return { ...stagedState, rows: rows };
        });
      }
    }
  }
  private async _page(cursor: number, signal: AbortSignal) {
    try {
      const stageResult = await this._api.stage1({ ...this._live!, cursor, signal });
      this._patch((stagedState) => ({
        ...stagedState,
        phase: 'ready',
        more: false,
        next: stageResult.next,
        items: cursor ? stagedState.items.concat(stageResult.items) : stageResult.items,
        ...(cursor ? {} : { total: stageResult.total, chats: stageResult.chats, before: stageResult.before }),
      }));
      if (stageResult.items.length) {
        this._fill(
          stageResult.items.map((item) => item.chatId),
          signal,
        );
      }
    } catch (error) {
      if (isAbort(error)) {
        return;
      }
      this._patch((stagedState) => ({ ...stagedState, phase: cursor ? stagedState.phase : 'error', more: false }));
    }
  }
  public start = (): void => {
    this._control?.abort();
    const abortController = (this._control = new AbortController());
    this._save({ phase: 's1', items: [], rows: {}, next: null, more: false });
    this._page(0, abortController.signal);
  };
  public loadMore = (): void => {
    const current = this.$state();
    if (current.phase !== 'ready' || current.more || current.next == null) {
      return;
    }
    this._patch((stagedState) => ({ ...stagedState, more: true }));
    this._page(current.next, this._control!.signal);
  };
  public cancel = (): void => {
    this._control?.abort();
    this._control = new AbortController();
    this._patch((stagedState) => {
      if (stagedState.phase === 's1') {
        return { ...stagedState, phase: 'cancelled' };
      }
      const rows = { ...stagedState.rows };
      stagedState.items.forEach((item) => {
        if (!rows[item.chatId]) {
          rows[item.chatId] = { isError: true };
        }
      });
      return { ...stagedState, rows, more: false, next: null, stopped: true };
    });
  };
  public retryRow = (id: string): void => {
    this._patch((stagedState) => {
      const rows = { ...stagedState.rows };
      delete rows[id];
      return { ...stagedState, rows: rows };
    });
    this._fill([id], this._control!.signal);
  };
}

/** chat-side stage 3: the matches inside one chat (the prototype's `useComplexSearchMatches`) */
export class ComplexSearchMatches {
  public readonly $state = signal<{ rows: MatchRecord[]; loading: boolean; key: number }>({
    rows: [],
    loading: false,
    key: 0,
  });
  private _control: AbortController | null = null;
  private _last: any[] = [];
  constructor(private _api: ComplexSearchApi) {}
  public bind(ranQuery: RanQuery | null, filters: any, modes: any, chatId: string): void {
    const signal = [ranQuery, filters, modes, chatId];
    if (signal.every((value, index) => value === this._last[index])) {
      return;
    }
    this._last = signal;
    this._control?.abort();
    if (!ranQuery) {
      this.$state.update((previous) => ({ rows: [], loading: false, key: previous.key + 1 }));
      return;
    }
    const abortController = (this._control = new AbortController());
    this.$state.update((previous) => ({ rows: [], loading: true, key: previous.key }));
    this._api
      .stage3({ ranQuery: ranQuery, filters, modes, chatId, signal: abortController.signal })
      .then((rows) => this.$state.update((previous) => ({ rows, loading: false, key: previous.key + 1 })))
      .catch((error) => {
        if (!isAbort(error)) {
          this.$state.update((previous) => ({ rows: [], loading: false, key: previous.key + 1 }));
        }
      });
  }
  public destroy(): void {
    this._control?.abort();
  }
}
