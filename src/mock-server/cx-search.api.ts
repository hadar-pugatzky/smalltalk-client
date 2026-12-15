import { Injectable } from '@angular/core';
import { applyFacets } from '../app/core/domain/facets.util';
import { groupByChat, snipAround } from '../app/core/domain/query.engine';
import { stMatchText } from '../app/core/domain/file-content.util';
import { CXS_PAGE } from '../app/core/consts/cx.consts';
import { CxApi, CxRow, CxStage1Req, CxStage1Res } from '../app/core/types/cx.types';
import { MatchRec, RanQuery } from '../app/core/types/query.types';

/**
 * Mock server for the 3-stage complex search (in-process, with latency).
 * The results it pages over are the client's own evaluated query (`ran`) —
 * a real backend would receive the query and evaluate it server-side.
 */
const wait = (ms: number, signal?: AbortSignal) =>
  new Promise<void>((res, rej) => {
    if (signal && signal.aborted) return rej(new DOMException('aborted', 'AbortError'));
    const t = setTimeout(res, ms);
    signal &&
      signal.addEventListener(
        'abort',
        () => {
          clearTimeout(t);
          rej(new DOMException('aborted', 'AbortError'));
        },
        { once: true },
      );
  });
const hash = (s: string) => {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return Math.abs(h);
};

@Injectable()
export class MockCxApi implements CxApi {
  private _cache = new WeakMap<RanQuery, Map<string, any>>();
  /** demo: some rows fail on their first stage-2 attempt */
  private _failed = new Set<string>();

  private _groups(ran: RanQuery, filters: any, modes: any, sort: string) {
    let per = this._cache.get(ran);
    if (!per) this._cache.set(ran, (per = new Map()));
    const k = JSON.stringify([filters, modes, sort || 'hits']);
    if (per.has(k)) return per.get(k);
    const shown = applyFacets(ran.results, filters, modes, ran.terms || []);
    let groups = groupByChat(shown);
    if ((sort || 'hits') === 'recent') {
      const order = new Map<string, number>();
      ran.results.forEach((r, i) => order.set(r.msg.id, i));
      groups = groups.slice().sort((a, b) => (order.get(b.last.msg.id) || 0) - (order.get(a.last.msg.id) || 0));
    }
    const v = { shown, groups, byChat: new Map(groups.map((g) => [g.chat.id, g])) };
    per.set(k, v);
    return v;
  }

  public async stage1({ ran, filters, modes, sort, cursor = 0, signal }: CxStage1Req): Promise<CxStage1Res> {
    await wait(cursor ? 900 : 1300, signal);
    const { shown, groups } = this._groups(ran, filters, modes, sort);
    return {
      total: shown.length,
      chats: groups.length,
      before: ran.results.length,
      items: groups.slice(cursor, cursor + CXS_PAGE).map((g: any) => ({ chatId: g.chat.id, n: g.n })),
      next: cursor + CXS_PAGE < groups.length ? cursor + CXS_PAGE : null,
    };
  }

  public async stage2({
    ran,
    filters,
    modes,
    sort,
    chatIds,
    signal,
  }: CxStage1Req & { chatIds: string[] }): Promise<Record<string, CxRow>> {
    await wait(1000, signal);
    const { byChat } = this._groups(ran, filters, modes, sort);
    const terms = ran.terms || [],
      out: Record<string, CxRow> = {};
    chatIds.forEach((id) => {
      const key = id + '|' + JSON.stringify(filters);
      if (hash(id) % 9 === 0 && !this._failed.has(key)) {
        this._failed.add(key);
        out[id] = { err: true };
        return;
      }
      const g = byChat.get(id);
      if (!g) {
        out[id] = { err: true };
        return;
      }
      const mt = stMatchText(g.first.msg, terms);
      out[id] = {
        chat: g.chat,
        msgId: g.first.msg.id,
        t: g.last.msg.t,
        src: mt.src,
        snippet: snipAround(mt.text, terms),
        attach: !!g.first.msg.attach,
      };
    });
    return out;
  }

  public async stage3({
    ran,
    filters,
    modes,
    chatId,
    signal,
  }: {
    ran: RanQuery;
    filters: any;
    modes: any;
    chatId: string;
    signal?: AbortSignal;
  }): Promise<MatchRec[]> {
    await wait(700, signal);
    return applyFacets(ran.results, filters, modes, ran.terms || []).filter((r) => r.chat.id === chatId);
  }
}
