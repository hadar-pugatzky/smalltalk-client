import { argMin } from '@core/domain/array.util';
import {
  Component,
  ChangeDetectionStrategy,
  AfterViewInit,
  OnDestroy,
  inject,
  viewChild,
  ElementRef,
  signal,
  computed,
  effect,
  untracked,
} from '@angular/core';
import { IconComponent } from '@shared/atoms/icon/icon.component';
import { AvatarComponent } from '@shared/atoms/avatar/avatar.component';
import { PersonNameComponent } from '@shared/molecules/person-name/person-name.component';
import { OutsideDirective } from '@shared/atoms/outside/outside.directive';
import { QpMarkComponent } from './qp-mark.component';
import { QpPanelComponent } from './qp-panel.component';
import { QColBodyComponent } from './qcol-body.component';
import { QSortComponent } from './qsort.component';
import { AppStore } from '@core/state/app.store';
import { TZ, readLS, D, writeLS } from '@core/data/corpus.db';
import { qpName, qpMsgText, STQ } from '@core/domain/queues.model';
import { QCfg, QGroupRow } from '@features/queues/types/queue-board.types';
import { QP_LS } from '@features/queues/consts/queue-board.consts';
import { skelOwner } from '@core/ui-state/skeleton-clock.util';

/** Organism · the saved-search queue board */
@Component({
  selector: 'app-queue-board',
  standalone: true,
  imports: [
    IconComponent,
    AvatarComponent,
    PersonNameComponent,
    OutsideDirective,
    QpMarkComponent,
    QpPanelComponent,
    QColBodyComponent,
    QSortComponent,
  ],
  changeDetection: ChangeDetectionStrategy.Default,
  styleUrl: './queue-board.component.scss',
  templateUrl: './queue-board.component.html',
})
export class QueueBoardComponent implements AfterViewInit, OnDestroy {
  public readonly store = inject(AppStore);
  public readonly TZ = TZ;
  public min = Math.min;
  public name = qpName;
  public msgText = qpMsgText;
  public entry = STQ.entry;
  public entryFull = STQ.entryFull;
  public byName = STQ.byName;
  public owner = STQ.owner;
  private _$boardEl = viewChild<ElementRef<HTMLElement>>('board');
  public readonly $c = signal<QCfg>({
    order: [],
    col: {},
    hideEmpty: false,
    dense: false,
    grouped: true,
    sort: {},
    ...readLS<any>(QP_LS, {}),
  });
  public readonly $sortLoad = signal<Record<string, boolean>>({});
  public readonly $over = signal<string | null>(null);
  public readonly $dragging = signal<string | null>(null);
  public readonly $viewOpen = signal(false);
  public readonly $tick = signal(0);
  public tabSwap: string | null = null;
  private _drag: string | null = null;
  private _sortT: Record<string, any> = {};
  private _iv: any;
  private _wheelOff: (() => void) | null = null;

  public readonly $seenMap = computed(() => this.store.$st().qSeen || {});
  public readonly $qs = computed(() => STQ.active(this.store.$st() as any));
  public readonly $order = computed(() => {
    const o = this.$c().order,
      qs = this.$qs();
    return [...o.filter((id) => qs.some((q) => q.id === id)), ...qs.map((q) => q.id).filter((id) => !o.includes(id))];
  });
  public readonly $cols = computed(() => {
    const qs = this.$qs(),
      cfg = this.$c();
    return this.$order()
      .map((id) => qs.find((q) => q.id === id)!)
      .filter((q) => !(cfg.hideEmpty && !this.pendOf(q.id).length));
  });
  public readonly $pnl = computed(() => {
    const p = this.store.$st().qPanel,
      cfg = this.$c();
    return p && this.$cols().some((q) => q.id === p.q && !cfg.col[q.id]) && D.chats.some((x) => x.id === p.c)
      ? p
      : null;
  });
  public qLoad = () => skelOwner('qboard', 'init', 1100);

  constructor() {
    effect(() => {
      const f = this.store.$st().qFocus,
        p = this.$pnl(),
        t = (f && f.q) || (p && p.q);
      if (t) {
        untracked(() =>
          requestAnimationFrame(() => {
            this._center(t);
            requestAnimationFrame(() => this._center(t));
          }),
        );
      }
    });
  }
  public ngAfterViewInit(): void {
    this._iv = setInterval(() => this.$tick.update((n) => n + 1), 60000);
    this._bindWheel();
  }
  public ngOnDestroy(): void {
    clearInterval(this._iv);
    this._wheelOff?.();
    Object.values(this._sortT).forEach(clearTimeout);
  }

  public setCfg(p: Partial<QCfg> | ((c: QCfg) => Partial<QCfg>)): void {
    this.$c.update((c) => {
      const n = { ...c, ...(typeof p === 'function' ? p(c) : p) };
      writeLS(QP_LS, n);
      return n;
    });
  }
  public setSort(qid: string, v: string): void {
    this.setCfg((c) => ({ sort: { ...c.sort, [qid]: v } }));
    clearTimeout(this._sortT[qid]);
    this.$sortLoad.update((m) => ({ ...m, [qid]: true }));
    this._sortT[qid] = setTimeout(() => this.$sortLoad.update((m) => ({ ...m, [qid]: false })), 700);
  }
  public setCol(qid: string, v: boolean): void {
    this.setCfg((c) => ({ col: { ...c.col, [qid]: v } }));
    if (v && this.$pnl()?.q === qid) {
      this.store.dispatch({ type: 'SET', qPanel: null });
    }
  }
  public setH(qid: string, v: boolean): void {
    this.tabSwap = qid;
    this.setCfg((c) => ({ hist: { ...(c.hist || {}), [qid]: v } }));
  }

  public pendOf(qid: string): any[] {
    return STQ.pend(this.store.$st() as any, qid);
  }
  public histOf(q: any): QGroupRow[] {
    const seen = this.$seenMap();
    return STQ.itemsOf(q)
      .filter((i: any) => seen[i.id])
      .sort((a: any, b: any) => (seen[b.id].at || '').localeCompare(seen[a.id].at || '') || b.key.localeCompare(a.key))
      .map((i: any) => ({ q: q.id, c: i.chatId, items: [i] }));
  }
  public groups(qid: string): QGroupRow[] {
    const cfg = this.$c(),
      items = this.pendOf(qid)
        .slice()
        .sort((a, b) => b.key.localeCompare(a.key));
    const G: QGroupRow[] = cfg.grouped
      ? items.reduce<{ rows: QGroupRow[]; m: Record<string, QGroupRow> }>(
          (acc, i) => {
            if (!acc.m[i.chatId]) {
              acc.m[i.chatId] = { q: qid, c: i.chatId, items: [] };
              acc.rows.push(acc.m[i.chatId]);
            }
            acc.m[i.chatId].items.push(i);
            return acc;
          },
          { rows: [], m: {} },
        ).rows
      : items.map((i) => ({ q: qid, c: i.chatId, items: [i] }));
    const s = cfg.sort[qid] || 'new',
      ttl = (id: string) => (D.chats.find((c) => c.id === id) || ({} as any)).title || '';
    G.sort(
      s === 'old'
        ? (a, b) => a.items[a.items.length - 1].key.localeCompare(b.items[b.items.length - 1].key)
        : s === 'sender'
          ? (a, b) =>
              cfg.grouped
                ? ttl(a.c).localeCompare(ttl(b.c))
                : qpName(a.items[0].sender).localeCompare(qpName(b.items[0].sender))
          : (a, b) => b.items[0].key.localeCompare(a.items[0].key),
    );
    return G;
  }
  public cardModel(g: QGroupRow): any {
    const c: any = D.chats.find((x) => x.id === g.c);
    if (!c) {
      return null;
    }
    const i = g.items[0],
      m = c.days.flatMap((d: any) => d.msgs || []).find((x: any) => x.id === i.msgId) || {};
    return { c, i, m, n: g.items.length, k: g.q + g.c + i.id };
  }
  public isSel(g: QGroupRow): boolean {
    const p = this.$pnl();
    return !!p && p.q === g.q && p.c === g.c;
  }
  public open(g: QGroupRow): void {
    if (!this.isSel(g)) {
      this.store.dispatch({ type: 'SET', qPanel: { q: g.q, c: g.c } });
    }
  }
  public seenAll(g: QGroupRow): void {
    this.store.dispatch({ type: 'Q_SEEN', ids: g.items.map((i) => i.id) });
  }

  private _center(qid: string): void {
    const bd = this._$boardEl()?.nativeElement,
      col = bd && bd.querySelector('[data-qcol="' + qid + '"]');
    if (!bd || !col) {
      return;
    }
    const a = col.getBoundingClientRect(),
      b = bd.getBoundingClientRect();
    bd.scrollLeft += a.left + a.width / 2 - (b.left + b.width / 2);
  }
  /** wheel gesture lock: the axis chosen when a wheel gesture starts holds until the wheel idles */
  private _bindWheel(): void {
    const bd = this._$boardEl()?.nativeElement;
    if (!bd) {
      return;
    }
    /* wheel gesture state, kept between events */
    const ws: { acc: number; lock: number; mode: string | null; lockCb: Element | null; last: number } = {
      acc: 0,
      lock: 0,
      mode: null,
      lockCb: null,
      last: 0,
    };
    const IDLE = 220;
    const canV = (cb: Element | null, dy: number) =>
      !!cb &&
      cb.scrollHeight > cb.clientHeight + 1 &&
      (dy < 0 ? cb.scrollTop > 0 : cb.scrollTop + cb.clientHeight < cb.scrollHeight - 1);
    const h = (e: WheelEvent) => {
      const now = Date.now(),
        isHoriz = e.shiftKey || Math.abs(e.deltaX) > Math.abs(e.deltaY);
      const cb = (e.target as Element).closest?.('.qp-cb') || null;
      if (now - ws.last > IDLE) {
        ws.mode = isHoriz ? 'nh' : canV(cb, e.deltaY) ? 'v' : 'h';
        ws.lockCb = cb;
      }
      ws.last = now;
      if (ws.mode === 'v') {
        if (isHoriz || cb !== ws.lockCb || !canV(cb, e.deltaY)) {
          e.preventDefault();
        }
        return;
      }
      if (isHoriz) {
        return;
      }
      e.preventDefault();
      if (ws.mode === 'nh' || bd.scrollWidth <= bd.clientWidth) {
        return;
      }
      const d = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? bd.clientWidth : 1);
      if (!bd.closest('.po')) {
        bd.scrollLeft -= d;
        return;
      }
      if (now < ws.lock) {
        return;
      }
      ws.acc += d;
      if (Math.abs(ws.acc) < 24) {
        return;
      }
      const dir = Math.sign(ws.acc);
      ws.acc = 0;
      const cs = [...bd.querySelectorAll('[data-qcol]')],
        b = bd.getBoundingClientRect(),
        mid = b.left + b.width / 2;
      const i = Math.max(
        0,
        argMin(cs, (c) => {
          const r = c.getBoundingClientRect();
          return Math.abs(r.left + r.width / 2 - mid);
        }),
      );
      const t = cs[Math.max(0, Math.min(cs.length - 1, i + dir))];
      if (!t || t === cs[i]) {
        return;
      }
      const r = t.getBoundingClientRect();
      ws.lock = now + 380;
      bd.scrollBy({ left: r.left + r.width / 2 - mid, behavior: 'smooth' });
    };
    bd.addEventListener('wheel', h, { passive: false });
    this._wheelOff = () => bd.removeEventListener('wheel', h);
  }
  public dragStart(e: DragEvent, id: string): void {
    this._drag = id;
    this.$dragging.set(id);
    if (e.dataTransfer) {
      e.dataTransfer.effectAllowed = 'move';
      e.dataTransfer.setData('text/plain', id);
    }
  }
  public dragEnd(): void {
    this._drag = null;
    this.$over.set(null);
    this.$dragging.set(null);
  }
  public bdOver(e: DragEvent): void {
    if (!this._drag) {
      return;
    }
    e.preventDefault();
    const bd = this._$boardEl()!.nativeElement,
      cs = [...bd.querySelectorAll<HTMLElement>('[data-qcol]')];
    if (!cs.length) {
      return;
    }
    const x = e.clientX,
      isRtl = getComputedStyle(bd).direction === 'rtl',
      order = this.$order();
    const c =
      cs[
        Math.max(
          0,
          argMin(cs, (el) => {
            const r = el.getBoundingClientRect();
            return x < r.left ? r.left - x : x > r.right ? x - r.right : 0;
          }),
        )
      ];
    const r = c.getBoundingClientRect(),
      mid = r.left + r.width / 2,
      isBef = isRtl ? x > mid : x < mid,
      id = c.dataset['qcol']!;
    const at = order.indexOf(id) + (isBef ? 0 : 1),
      fi = order.indexOf(this._drag);
    const k = fi === at || fi + 1 === at ? null : id + (isBef ? ':s' : ':e');
    if (k !== this.$over()) {
      this.$over.set(k);
    }
  }
  public bdDrop(e: DragEvent): void {
    e.preventDefault();
    const from = this._drag,
      ov = this.$over();
    this.dragEnd();
    if (!from || !ov) {
      return;
    }
    const [id, side] = ov.split(':');
    const o = this.$order().filter((x) => x !== from);
    o.splice(o.indexOf(id) + (side === 'e' ? 1 : 0), 0, from);
    this.setCfg({ order: o });
  }
}
