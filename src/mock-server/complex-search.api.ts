import { range } from '@core/domain/array.util';
import { Injectable } from '@angular/core';
import { applyFacets } from '../app/core/domain/facets.util';
import { groupByChat, snipAround } from '../app/core/domain/query.engine';
import { findMatchText } from '../app/core/domain/file-content.util';
import { COMPLEX_SEARCHES_PAGE } from '../app/core/consts/complex-search.consts';
import {
  ComplexSearchApi,
  ComplexSearchRow,
  ComplexSearchStage1Request,
  ComplexSearchStage1Results,
} from '../app/core/types/complex-search.types';
import { MatchRecord, RanQuery } from '../app/core/types/query.types';

/**
 * Mock server for the 3-stage complex search (in-process, with latency).
 * The results it pages over are the client's own evaluated query (`ran`) —
 * a real backend would receive the query and evaluate it server-side.
 */
const wait = (delay: number, signal?: AbortSignal) =>
  new Promise<void>((results, reject) => {
    if (signal && signal.aborted) {
      return reject(new DOMException('aborted', 'AbortError'));
    }
    const timer = setTimeout(results, delay);
    signal &&
      signal.addEventListener(
        'abort',
        () => {
          clearTimeout(timer);
          reject(new DOMException('aborted', 'AbortError'));
        },
        { once: true },
      );
  });
const hash = (text: string) =>
  Math.abs(range(text.length).reduce((hash, index) => (hash * 31 + text.charCodeAt(index)) | 0, 0));

@Injectable()
export class MockComplexSearchApi implements ComplexSearchApi {
  private _cache = new WeakMap<RanQuery, Map<string, any>>();
  /** demo: some rows fail on their first stage-2 attempt */
  private _failed = new Set<string>();

  private _groups(ranQuery: RanQuery, filters: any, modes: any, sort: string) {
    const per = this._cache.get(ranQuery) || new Map<string, any>();
    this._cache.set(ranQuery, per);
    const cacheKey = JSON.stringify([filters, modes, sort || 'hits']);
    if (per.has(cacheKey)) {
      return per.get(cacheKey);
    }
    const shown = applyFacets(ranQuery.results, filters, modes, ranQuery.terms || []);
    const order = new Map<string, number>(ranQuery.results.map((matchRecord, index) => [matchRecord.msg.id, index]));
    const groups =
      (sort || 'hits') === 'recent'
        ? groupByChat(shown)
            .slice()
            .sort(
              (firstChatGroup, secondChatGroup) =>
                (order.get(secondChatGroup.last.msg.id) || 0) - (order.get(firstChatGroup.last.msg.id) || 0),
            )
        : groupByChat(shown);
    const view = { shown, groups, byChat: new Map(groups.map((chatGroup) => [chatGroup.chat.id, chatGroup])) };
    per.set(cacheKey, view);
    return view;
  }

  public async stage1({
    ran: ranQuery,
    filters,
    modes,
    sort,
    cursor = 0,
    signal,
  }: ComplexSearchStage1Request): Promise<ComplexSearchStage1Results> {
    await wait(cursor ? 900 : 1300, signal);
    const { shown, groups } = this._groups(ranQuery, filters, modes, sort);
    return {
      total: shown.length,
      chats: groups.length,
      before: ranQuery.results.length,
      items: groups
        .slice(cursor, cursor + COMPLEX_SEARCHES_PAGE)
        .map((group: any) => ({ chatId: group.chat.id, n: group.n })),
      next: cursor + COMPLEX_SEARCHES_PAGE < groups.length ? cursor + COMPLEX_SEARCHES_PAGE : null,
    };
  }

  public async stage2({
    ran: ranQuery,
    filters,
    modes,
    sort,
    chatIds,
    signal,
  }: ComplexSearchStage1Request & { chatIds: string[] }): Promise<Record<string, ComplexSearchRow>> {
    await wait(1000, signal);
    const { byChat } = this._groups(ranQuery, filters, modes, sort);
    const terms = ranQuery.terms || [],
      out: Record<string, ComplexSearchRow> = {};
    chatIds.forEach((id) => {
      const key = id + '|' + JSON.stringify(filters);
      if (hash(id) % 9 === 0 && !this._failed.has(key)) {
        this._failed.add(key);
        out[id] = { err: true };
        return;
      }
      const group = byChat.get(id);
      if (!group) {
        out[id] = { err: true };
        return;
      }
      const matchText = findMatchText(group.first.msg, terms);
      out[id] = {
        chat: group.chat,
        msgId: group.first.msg.id,
        t: group.last.msg.t,
        src: matchText.src,
        snippet: snipAround(matchText.text, terms),
        attach: !!group.first.msg.attach,
      };
    });
    return out;
  }

  public async stage3({
    ran: ranQuery,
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
  }): Promise<MatchRecord[]> {
    await wait(700, signal);
    return applyFacets(ranQuery.results, filters, modes, ranQuery.terms || []).filter(
      (matchRecord) => matchRecord.chat.id === chatId,
    );
  }
}
