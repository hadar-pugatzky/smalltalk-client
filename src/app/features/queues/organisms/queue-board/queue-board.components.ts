import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  OnDestroy,
  TemplateRef,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { D, TZ } from '@core/data/corpus.db';
import { STQ, qpMsgText, qpName } from '@core/domain/queues.model';
import { readLS, writeLS } from '@core/data/corpus.db';
import { skW, skelOwner } from '@core/ui-state/skeleton-clock.util';
import { AppStore } from '@core/state/app.store';
import { IconComponent } from '@shared/atoms/icon/icon.component';
import { AvatarComponent } from '@shared/atoms/avatar/avatar.component';
import { SkelComponent, SkelNoteComponent } from '@shared/atoms/skeleton/skeleton.component';
import { OutsideDirective } from '@shared/atoms/outside/outside.directive';
import { PersonNameComponent } from '@shared/molecules/person-name/person-name.component';
import { Infinite } from '@shared/molecules/infinite/infinite-scroll.component';
import { QCfg, QGroupRow } from '@features/queues/types/queue-board.types';
import { QP_LS, QP_N } from '@features/queues/consts/queue-board.consts';

/** Atom · text with the first occurrence of `w` marked */
@Component({
  selector: 'st-qp-mark',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [':host{display:contents}'],
  template: `@let p = parts();
    @if (p) {
      {{ p[0] }}<mark>{{ p[1] }}</mark
      >{{ p[2] }}
    } @else {
      {{ text() }}
    }`,
})
export class QpMarkComponent {
  readonly text = input('');
  readonly w = input('');
  readonly parts = computed(() => {
    const t = this.text() || '',
      w = this.w() || '';
    if (!t || !w) return null;
    const i = t.toLowerCase().indexOf(w.toLowerCase());
    if (i < 0) return null;
    return [t.slice(0, i), t.slice(i, i + w.length), t.slice(i + w.length)];
  });
}

/** Molecule · context panel: the queue's hits inside one chat, with surrounding messages */
@Component({
  selector: 'st-qp-panel',
  standalone: true,
  imports: [IconComponent, AvatarComponent, PersonNameComponent, OutsideDirective, QpMarkComponent],
  changeDetection: ChangeDetectionStrategy.Default,
  styles: [':host{display:contents}'],
  template: ` @if (chat() && queue()) {
    @let c = chat();
    @let q = queue();
    @let isGrp = c.type === 'group';
    <div class="qp-pn">
      <div class="qp-pn-h">
        <div
          st-avatar
          [name]="c.title"
          [letter]="c.letter"
          [color]="c.color"
          [size]="40"
          [square]="isGrp"
        ></div>
        <div class="qp-pn-t">
          <b>{{ c.title }}</b><span
            >{{ D.appById[c.appId]?.name || '' }} ·
            {{ isGrp ? 'קבוצה · ' + c.participants.length + ' משתתפים' : 'שיחה פרטית' }}</span
          >
        </div>
        <button
          class="qp-ib"
          title="סגור"
          (click)="store.dispatch({ type: 'SET', qPanel: null })"
        >
          <svg
            st-icon
            name="close"
            [size]="18"
          ></svg>
        </button>
      </div>
      <div class="qp-pn-tb">
        <span class="qp-qtag"><i [style.background]="q.col"></i>{{ q.name }}</span>
        <span class="qp-mut">{{ pend().length ? pend().length + ' בתור' : 'הכול נצפה' }}</span>
        <div style="flex:1"></div>
        @if (foreign()) {
          <div
            style="position:relative"
            (stOutside)="trOpen.set(false)"
          >
            <button
              class="qp-ib"
              title="תרגום"
              (click)="trOpen.set(!trOpen())"
              [style.color]="tr() ? 'var(--c-accent)' : null"
              [style.background]="tr() ? 'color-mix(in srgb, var(--c-accent-2) 14%, transparent)' : null"
            >
              <svg
                st-icon
                name="translate"
                [size]="20"
              ></svg>
            </button>
            @if (trOpen()) {
              <div
                class="dd"
                style="position:absolute;top:36px;inset-inline-end:0;width:240px;padding:7px;z-index:20"
              >
                <div style="padding:6px 10px 8px;font-size:12px;color:var(--c-text-2);font-weight:600">בחר מתרגם</div>
                @for (t of D.translators; track t.id) {
                  <div
                    class="dd-app-item"
                    [class.on]="tr() === t.id"
                    (click)="tr.set(t.id); trOpen.set(false)"
                  >
                    <span style="color:var(--c-accent)"
                      ><svg
                        st-icon
                        name="translate"
                        [size]="16"
                      ></svg></span
                    ><span
                      class="nm"
                      style="font-size:13.5px"
                      >{{ t.name }}</span
                    >
                  </div>
                }
                <div style="height:1px;background:var(--c-border);margin:6px 4px"></div>
                <div
                  class="dd-app-item"
                  [class.on]="!tr()"
                  (click)="tr.set(null); trOpen.set(false)"
                >
                  <span style="color:var(--c-text-2)"
                    ><svg
                      st-icon
                      name="chat"
                      [size]="16"
                    ></svg></span
                  ><span
                    class="nm"
                    style="font-size:13.5px"
                    >טקסט מקור</span
                  >
                </div>
              </div>
            }
          </div>
        }
        <button
          class="qp-btn"
          (click)="openInChat()"
        >
          <svg
            st-icon
            name="goto"
            [size]="14"
          ></svg
          >פתח בשיחה
        </button>
        @if (pend().length) {
          <button
            class="qp-btn pri qp-seenall"
            (click)="store.dispatch({ type: 'Q_SEEN', ids: pendIds() })"
          >
            <svg
              st-icon
              name="check"
              [size]="14"
            ></svg
            >{{ pend().length > 1 ? 'סמן צ׳אט כנראה (' + pend().length + ')' : 'סמן כנראה' }}
          </button>
        }
      </div>
      <div
        class="qp-pn-b scroll"
        #body
      >
        @for (r of rows(); track r.k) {
          @switch (r.t) {
            @case ('more-b') {
              <button
                class="qp-more"
                (click)="upd('b')"
              >
                <svg
                  st-icon
                  name="chevup"
                  [size]="14"
                ></svg
                >עוד {{ r.n }} הודעות קודמות
              </button>
            }
            @case ('more-a') {
              <button
                class="qp-more"
                (click)="upd('a')"
              >
                <svg
                  st-icon
                  name="chevdown"
                  [size]="14"
                ></svg
                >עוד {{ r.n }} הודעות מאוחרות
              </button>
            }
            @case ('gap') {
              <button
                class="qp-gap"
                (click)="openGap(r.s0)"
              >
                <span>{{ r.n }} הודעות ביניים · הצג</span>
              </button>
            }
            @case ('day') {
              <div class="qp-day">{{ r.day }}</div>
            }
            @default {
              @let m = r.m;
              @let it = byMsg()[m.id];
              @let sn = it ? seen()[it.id] : null;
              <div
                class="qp-pm"
                [class.out]="m.dir === 'out'"
                [class.hit]="!!it"
                [class.done]="!!sn"
              >
                <div class="qp-bub">
                  @if (isGrp && m.dir !== 'out') {
                    <div class="qp-who">
                      <st-pname
                        [id]="m.sender"
                        [noMenu]="true"
                      />
                    </div>
                  }
                  <div
                    class="qp-txt"
                    dir="auto"
                  >
                    @if (m.attach && !m.text) {
                      <svg
                        st-icon
                        name="file"
                        [size]="13"
                      ></svg>
                    }
                    @if (it) {
                      <st-qp-mark
                        [text]="msgText(m)"
                        [w]="it.hit"
                      />
                    } @else {
                      {{ msgText(m) }}
                    }
                  </div>
                  @if (tr() && m.tr) {
                    <div class="qp-trl">{{ m.tr }}</div>
                  }
                  <div class="qp-tm">{{ TZ(m.t) }}</div>
                </div>
                @if (it) {
                  @if (sn) {
                    <div class="qp-hb dn">
                      <svg
                        st-icon
                        name="check"
                        [size]="13"
                      ></svg
                      ><span>סומן {{ byName(sn.by) }} · {{ sn.at }}</span
                      ><button
                        class="qp-lnk"
                        (click)="store.dispatch({ type: 'Q_UNSEEN', id: it.id })"
                      >
                        החזר לתור
                      </button>
                    </div>
                  } @else {
                    <div class="qp-hb">
                      <span
                        class="qp-ent"
                        [title]="entryFull(it)"
                        ><svg
                          st-icon
                          name="queue"
                          [size]="12"
                        ></svg
                        >נכנס לתור {{ entry(it) }}</span
                      ><button
                        class="qp-ok"
                        (click)="store.dispatch({ type: 'Q_SEEN', ids: [it.id] })"
                      >
                        <svg
                          st-icon
                          name="check"
                          [size]="13"
                        ></svg
                        >נראה
                      </button>
                    </div>
                  }
                }
                @if (others()[m.id]; as oth) {
                  <div class="qp-oth">
                    @for (o2 of oth; track o2.id) {
                      <span><i [style.background]="o2.col"></i>גם בתור {{ o2.name }}</span>
                    }
                  </div>
                }
              </div>
            }
          }
        }
      </div>
    </div>
  }`,
})
export class QpPanelComponent {
  readonly store = inject(AppStore);
  readonly D = D;
  readonly TZ = TZ;
  readonly qid = input.required<string>();
  readonly chatId = input.required<string>();
  private body = viewChild<ElementRef<HTMLElement>>('body');
  readonly tr = signal<string | null>(null);
  readonly trOpen = signal(false);
  readonly ext = signal<Record<string, { b: number; a: number; g: Record<number, 1> }>>({});
  msgText = qpMsgText;
  byName = STQ.byName;
  entry = STQ.entry;
  entryFull = STQ.entryFull;
  readonly chat = computed<any>(() => D.chats.find((x) => x.id === this.chatId()) || null);
  readonly queue = computed<any>(() => this.store.st().queues.find((x: any) => x.id === this.qid()) || null);
  readonly key = computed(() => this.qid() + '|' + this.chatId());
  readonly M = computed(() => {
    const c = this.chat();
    return c ? c.days.flatMap((d: any) => (d.msgs || []).map((m: any) => ({ m, day: d.date }))) : [];
  });
  readonly seen = computed(() => this.store.st().qSeen || {});
  readonly items = computed(() => {
    const q = this.queue();
    return q ? STQ.itemsOf(q).filter((i: any) => i.chatId === this.chatId()) : [];
  });
  readonly byMsg = computed(() => Object.fromEntries(this.items().map((i: any) => [i.msgId, i])));
  readonly pend = computed(() => this.items().filter((i: any) => !this.seen()[i.id]));
  readonly pendIds = computed(() => this.pend().map((i: any) => i.id));
  readonly foreign = computed(() => this.M().some((x: any) => x.m.tr));
  readonly others = computed(() => {
    const o: Record<string, any[]> = {};
    STQ.active(this.store.st() as any).forEach((q) => {
      if (q.id !== this.qid())
        STQ.itemsOf(q).forEach((i: any) => {
          if (i.chatId === this.chatId()) (o[i.msgId] = o[i.msgId] || []).push(q);
        });
    });
    return o;
  });
  readonly rows = computed(() => {
    const M = this.M(),
      bm = this.byMsg(),
      cx = this.ext()[this.key()] || { b: 0, a: 0, g: {} };
    const hits = M.map((x: any, i: number) => (bm[x.m.id] ? i : -1)).filter((i: number) => i >= 0);
    const out: number[][] = [];
    if (hits.length) {
      const R = hits.map((h: number) => [h - QP_N, h + QP_N]);
      R[0][0] -= cx.b * 5;
      R[R.length - 1][1] += cx.a * 5;
      R.forEach((r: number[]) => {
        r[0] = Math.max(0, r[0]);
        r[1] = Math.min(M.length - 1, r[1]);
      });
      R.forEach((r: number[]) => {
        const l = out[out.length - 1];
        if (l && (r[0] <= l[1] + 1 || (cx.g as any)[r[0]])) l[1] = Math.max(l[1], r[1]);
        else out.push(r.slice());
      });
    }
    const rows: any[] = [];
    if (out.length && out[0][0] > 0) rows.push({ t: 'more-b', k: 'mb', n: Math.min(5, out[0][0]) });
    let prevDay: string | null = null;
    out.forEach((r, ri) => {
      if (ri) rows.push({ t: 'gap', k: 'g' + ri, n: r[0] - out[ri - 1][1] - 1, s0: r[0] });
      for (let i = r[0]; i <= r[1]; i++) {
        if (M[i].day !== prevDay) {
          prevDay = M[i].day;
          rows.push({ t: 'day', k: 'd' + i, day: M[i].day });
        }
        rows.push({ t: 'msg', k: M[i].m.id, m: M[i].m });
      }
    });
    const last = out.length ? out[out.length - 1][1] : M.length - 1;
    if (last < M.length - 1) rows.push({ t: 'more-a', k: 'ma', n: Math.min(5, M.length - 1 - last) });
    return rows;
  });
  constructor() {
    effect(() => {
      this.key();
      untracked(() =>
        requestAnimationFrame(() => {
          const b = this.body()?.nativeElement,
            h =
              b && ((b.querySelector('.qp-pm.hit:not(.done)') || b.querySelector('.qp-pm.hit')) as HTMLElement | null);
          if (b && h) b.scrollTop = h.offsetTop - b.offsetTop - 90;
        }),
      );
    });
  }
  private cx() {
    return this.ext()[this.key()] || { b: 0, a: 0, g: {} };
  }
  upd(k: 'a' | 'b'): void {
    const v = this.cx();
    this.ext.update((e) => ({ ...e, [this.key()]: { ...v, [k]: v[k] + 1 } }));
  }
  openGap(s0: number): void {
    const v = this.cx();
    this.ext.update((e) => ({ ...e, [this.key()]: { ...v, g: { ...v.g, [s0]: 1 } } }));
  }
  openInChat(): void {
    const P = this.pend(),
      it = this.items();
    this.store.dispatch({ type: 'OPEN_Q_MSG', chatId: this.chatId(), msgId: (P[0] || it[0] || {}).msgId });
  }
}

/** Molecule · a queue column body: initial skeleton + paged reveal */
@Component({
  selector: 'st-qcol-body',
  standalone: true,
  imports: [IconComponent, NgTemplateOutlet, SkelComponent, SkelNoteComponent],
  changeDetection: ChangeDetectionStrategy.Default,
  styles: [':host{display:contents}'],
  template: ` <div
      class="qp-cb scroll"
      [class.qp-cb-in]="fade()"
      (scroll)="onScroll($event)"
    >
      @if (loading()) {
        <ng-container *ngTemplateOutlet="sk; context: { n: dense() ? 8 : 4 }" />
      } @else if (G().length) {
        <div class="qp-vl">
          @for (g of inf.shown(); track kOf(g)) {
            <div [attr.data-vk]="kOf(g)"><ng-container *ngTemplateOutlet="card(); context: { $implicit: g }" /></div>
          }
        </div>
        @if (inf.busy()) {
          <ng-container *ngTemplateOutlet="sk; context: { n: 2 }" /><st-skel-note text="טוען עוד…" />
        }
      } @else {
        <div class="qp-empty">
          <svg
            st-icon
            [name]="empty() ? 'queue' : 'check'"
            [size]="22"
          ></svg
          ><span>{{ empty() || 'אין פריטים ממתינים' }}</span>
        </div>
      }
    </div>
    <ng-template
      #sk
      let-n="n"
    >
      <div class="qp-vl">
        @for (i of rng(n); track i) {
          @if (dense()) {
            <div class="qp-dc sk-qd">
              <div class="sk-l">
                <span
                  st-skel
                  [w]="skW(i, ['48%', '36%', '56%'])"
                  [h]="12"
                ></span
                ><span class="g"></span
                ><span
                  st-skel
                  [w]="44"
                  [h]="10"
                ></span>
              </div>
              <span
                st-skel
                [w]="skW(i, ['84%', '70%', '92%'])"
                [h]="11"
              ></span>
            </div>
          } @else {
            <div class="qp-card sk-qc">
              <div class="sk-l">
                <span
                  st-skel
                  [w]="24"
                  [h]="24"
                  circle
                ></span
                ><span
                  st-skel
                  [w]="skW(i, ['42%', '34%', '50%'])"
                  [h]="12"
                ></span
                ><span class="g"></span
                ><span
                  st-skel
                  [w]="34"
                  [h]="10"
                ></span>
              </div>
              <span
                st-skel
                w="92%"
                [h]="13"
              ></span
              ><span
                st-skel
                [w]="skW(i, ['64%', '78%', '52%'])"
                [h]="13"
              ></span>
              <div class="sk-l">
                <span
                  st-skel
                  [w]="74"
                  [h]="10"
                ></span
                ><span class="g"></span
                ><span
                  st-skel
                  [w]="56"
                  [h]="24"
                  [r]="7"
                ></span>
              </div>
            </div>
          }
        }
      </div>
    </ng-template>`,
})
export class QColBodyComponent {
  readonly G = input<QGroupRow[]>([]);
  readonly card = input.required<TemplateRef<any>>();
  readonly dense = input(false);
  readonly loading = input(false);
  readonly fade = input(false);
  readonly empty = input('');
  readonly resetKey = input('');
  readonly inf = new Infinite<QGroupRow>(
    () => this.G(),
    () => this.resetKey(),
    20,
    20,
  );
  skW = skW;
  rng = (n: number) => Array.from({ length: n }, (_, i) => i);
  kOf = (g: QGroupRow) => g.q + g.c + g.items[0].id;
  onScroll(e: Event): void {
    const el = e.target as HTMLElement;
    if (!this.loading() && el.scrollTop + el.clientHeight >= el.scrollHeight - 240) this.inf.request();
  }
}

/** Molecule · per-column sort menu */
@Component({
  selector: 'st-qsort',
  standalone: true,
  imports: [IconComponent, OutsideDirective],
  changeDetection: ChangeDetectionStrategy.Default,
  styles: [':host{display:contents}'],
  template: ` <div
    class="qp-sort"
    (stOutside)="o.set(false)"
    (keydown.escape)="o.set(false)"
  >
    <button
      class="qp-sel"
      [class.on]="o()"
      (click)="o.set(!o())"
    >
      <svg
        st-icon
        name="sort"
        [size]="13"
      ></svg
      ><span>{{ cur()[1] }}</span>
    </button>
    @if (o()) {
      <div
        class="qp-sm"
        role="menu"
      >
        <div class="qp-sm-h">מיון</div>
        @for (x of opts(); track x[0]) {
          <button
            role="menuitemradio"
            [attr.aria-checked]="v() === x[0]"
            class="qp-sm-i"
            [class.on]="v() === x[0]"
            (click)="set.emit(x[0]); o.set(false)"
          >
            <span class="qp-sm-t"
              ><b>{{ x[1] }}</b
              ><small>{{ x[2] }}</small></span
            >
            @if (v() === x[0]) {
              <svg
                st-icon
                name="check"
                [size]="15"
              ></svg>
            }
          </button>
        }
      </div>
    }
  </div>`,
})
export class QSortComponent {
  readonly v = input('new');
  readonly grouped = input(true);
  readonly set = output<string>();
  readonly o = signal(false);
  readonly opts = computed(() => [
    ['new', 'נכנס אחרון', 'החדש ביותר למעלה'],
    ['old', 'נכנס ראשון', 'הוותיק ביותר למעלה'],
    ['sender', this.grouped() ? 'לפי צ׳אט' : 'לפי שולח', 'סדר א׳–ב׳'],
  ]);
  readonly cur = computed(() => this.opts().find((x) => x[0] === this.v()) || this.opts()[0]);
}

/** Organism · the saved-search queue board */
@Component({
  selector: 'st-queue-board',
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
  styles: [':host{display:contents}'],
  template: ` @let cfg = c();
    <div
      class="qp"
      [class.dense]="cfg.dense"
    >
      @if (qs().length) {
        <div
          class="qp-wrap"
          [class.po]="!!pnl()"
          [class.one]="cols().length === 1"
        >
          <div
            class="qp-board"
            #board
            (dragover)="bdOver($event)"
            (drop)="bdDrop($event)"
          >
            @for (q of cols(); track q.id) {
              @let P = pendOf(q.id);
              @let ins = over() && over()!.split(':')[0] === q.id ? (over()!.endsWith(':s') ? ' ins-s' : ' ins-e') : '';
              @let dg = dragging() === q.id ? ' dgn' : '';
              @if (cfg.col[q.id]) {
                <div
                  [attr.data-qcol]="q.id"
                  [class]="'qp-col cz' + ins + dg"
                >
                  <button
                    class="qp-rail"
                    title="הרחב"
                    (click)="setCol(q.id, false)"
                  >
                    <b>{{ P.length }}</b><i [style.background]="q.col"></i><span>{{ q.name }}</span>
                  </button>
                </div>
              } @else {
                @let hist = !!(cfg.hist || {})[q.id];
                @let s = cfg.sort[q.id] || 'new';
                @let HS = histOf(q);
                <div
                  [attr.data-qcol]="q.id"
                  [class]="'qp-col' + ins + dg + (pnl() && pnl()!.q === q.id ? ' act' : '')"
                >
                  <div
                    class="qp-ch"
                    draggable="true"
                    (dragstart)="dragStart($event, q.id)"
                    (dragend)="dragEnd()"
                  >
                    <span
                      class="qp-grip"
                      title="גרור לסידור"
                      ><svg
                        st-icon
                        name="dots"
                        [size]="14"
                      ></svg
                    ></span>
                    <i
                      class="qp-sq"
                      [style.background]="q.col"
                    ></i
                    ><b>{{ q.name }}</b
                    ><span class="qp-n">{{ P.length }}</span>
                    <button
                      class="qp-ib sm"
                      title="כווץ"
                      (click)="setCol(q.id, true)"
                    >
                      <svg
                        st-icon
                        name="minus"
                        [size]="14"
                      ></svg>
                    </button>
                  </div>
                  <div
                    class="qp-tabs"
                    role="tablist"
                  >
                    <button
                      role="tab"
                      [attr.aria-selected]="!hist"
                      [class.on]="!hist"
                      (click)="hist && setH(q.id, false)"
                    >
                      בתור<b>{{ P.length }}</b>
                    </button>
                    <button
                      role="tab"
                      [attr.aria-selected]="hist"
                      class="qp-htab"
                      [class.on]="hist"
                      (click)="!hist && setH(q.id, true)"
                    >
                      <svg
                        st-icon
                        name="check"
                        [size]="12"
                      ></svg
                      >נראו<b>{{ HS.length }}</b>
                    </button>
                  </div>
                  @if (!cfg.dense) {
                    <div class="qp-cm">
                      <span>{{ owner(q) }}</span>
                      <div style="flex:1"></div>
                      @if (!hist && P.length > 0) {
                        <st-qsort
                          [v]="s"
                          [grouped]="cfg.grouped"
                          (set)="$event !== s && setSort(q.id, $event)"
                        />
                      }
                    </div>
                  }
                  @if (hist) {
                    <st-qcol-body
                      [G]="HS"
                      [card]="hcardT"
                      [dense]="cfg.dense"
                      [fade]="tabSwap === q.id"
                      [loading]="qLoad()"
                      empty="עוד לא סומנו פריטים בתור הזה"
                      [resetKey]="q.id + '|h|' + cfg.dense"
                    />
                  } @else {
                    <st-qcol-body
                      [G]="groups(q.id)"
                      [card]="cardT"
                      [dense]="cfg.dense"
                      [fade]="tabSwap === q.id || sortLoad()[q.id] === false"
                      [loading]="qLoad() || !!sortLoad()[q.id]"
                      [resetKey]="q.id + '|' + s + '|' + cfg.grouped + '|' + cfg.dense"
                    />
                  }
                </div>
              }
            }
          </div>
          <div
            class="qp-view"
            (stOutside)="viewOpen.set(false)"
          >
            @if (viewOpen()) {
              <div class="qp-vm">
                <div class="qp-sm-h">תצוגה</div>
                <span
                  class="qp-tg qp-grp"
                  (click)="setCfg({ grouped: !cfg.grouped })"
                  ><span
                    class="qp-sw"
                    [class.on]="cfg.grouped"
                  ></span
                  >קבץ לפי צ׳אט</span
                >
                @if (qs().length > 1) {
                  <span
                    class="qp-tg"
                    (click)="setCfg({ hideEmpty: !cfg.hideEmpty })"
                    ><span
                      class="qp-sw"
                      [class.on]="cfg.hideEmpty"
                    ></span
                    >הסתר תורים ריקים</span
                  >
                }
                <div class="qp-seg">
                  <button
                    [class.on]="!cfg.dense"
                    (click)="cfg.dense && setCfg({ dense: false })"
                  >
                    רגיל</button
                  ><button
                    [class.on]="cfg.dense"
                    (click)="!cfg.dense && setCfg({ dense: true })"
                  >
                    צפוף
                  </button>
                </div>
              </div>
            }
            <button
              class="qp-vb"
              [class.on]="viewOpen()"
              (click)="viewOpen.set(!viewOpen())"
              title="אפשרויות תצוגה"
            >
              <svg
                st-icon
                name="sort"
                [size]="15"
              ></svg
              >תצוגה
            </button>
          </div>
          @if (pnl(); as p) {
            <st-qp-panel
              [qid]="p.q"
              [chatId]="p.c"
            />
          }
        </div>
      } @else {
        <div class="qp-none">
          <svg
            st-icon
            name="queue"
            [size]="40"
          ></svg
          ><b>אין תורים פעילים</b
          ><span
            >תור נפתח על חיפוש שמור. כל הודעה חדשה שמתאימה לחיפוש נכנסת אליו ונשארת עד שמישהו בצוות מסמן אותה
            כנראתה.</span
          >
          <button
            class="qp-btn pri"
            (click)="store.dispatch({ type: 'SET', page: 'profile' })"
          >
            <svg
              st-icon
              name="plus"
              [size]="14"
            ></svg
            >הפעל תור על חיפוש שמור
          </button>
        </div>
      }
    </div>

    <ng-template
      #okBtn
      let-g
    >
      <button
        class="qp-okb"
        [title]="g.items.length > 1 ? 'סמן את כל הצ׳אט כנראה' : 'סמן כנראה'"
        (click)="$event.stopPropagation(); seenAll(g)"
      >
        <svg
          st-icon
          name="check"
          [size]="14"
        ></svg
        >{{ c().dense ? '' : g.items.length > 1 ? 'סמן הכול' : 'נראה' }}
      </button>
    </ng-template>
    <ng-template
      #cardT
      let-g
    >
      @if (cardModel(g); as v) {
        @if (c().dense) {
          <div
            [attr.data-k]="v.k"
            class="qp-dc"
            [class.on]="isSel(g)"
            (click)="open(g)"
          >
            <div class="qp-dc-t">
              <b>{{ c().grouped ? v.c.title : name(v.i.sender) }}</b>
              @if (v.n > 1) {
                <span class="qp-dn">{{ v.n }}</span>
              }
              <div style="flex:1"></div>
              <span
                class="qp-time"
                [title]="entryFull(v.i) + ' · נשלחה ' + TZ(v.i.sent)"
                ><svg
                  st-icon
                  name="queue"
                  [size]="11"
                ></svg
                >{{ entry(v.i) }}</span
              >
              <button
                class="qp-okb"
                [title]="v.n > 1 ? 'סמן את כל הצ׳אט כנראה' : 'סמן כנראה'"
                (click)="$event.stopPropagation(); seenAll(g)"
              >
                <svg
                  st-icon
                  name="check"
                  [size]="14"
                ></svg>
              </button>
            </div>
            <div
              class="qp-dc-s"
              dir="auto"
            >
              <st-qp-mark
                [text]="msgText(v.m)"
                [w]="v.i.hit"
              />
            </div>
          </div>
        } @else {
          <div
            [attr.data-k]="v.k"
            [class]="'qp-stw l' + min(v.n, 3)"
          >
            @if (v.n > 2) {
              <i class="qp-ly a"></i>
            }
            @if (v.n > 1) {
              <i class="qp-ly b"></i>
            }
            <div
              class="qp-card"
              [class.on]="isSel(g)"
              (click)="open(g)"
            >
              <div class="qp-card-h">
                <div
                  st-avatar
                  [name]="name(v.i.sender)"
                  [letter]="name(v.i.sender)[0]"
                  [color]="v.c.color"
                  [size]="24"
                ></div>
                <div class="qp-hn">
                  <b
                    ><st-pname
                      [id]="v.i.sender"
                      [noMenu]="true"
                  /></b>
                  @if (v.c.type === 'group') {
                    <span>{{ v.c.title }}</span>
                  }
                </div>
                <span
                  class="qp-time"
                  title="זמן שליחה"
                  >{{ TZ(v.i.sent) }}</span
                >
              </div>
              <div
                class="qp-big"
                dir="auto"
              >
                <st-qp-mark
                  [text]="msgText(v.m)"
                  [w]="v.i.hit"
                />
              </div>
              <div class="qp-card-f">
                <span
                  class="qp-ent"
                  [title]="entryFull(v.i) + ' · נשלחה ' + TZ(v.i.sent)"
                  ><svg
                    st-icon
                    name="queue"
                    [size]="12"
                  ></svg
                  ><span class="qp-ent-t">{{ entry(v.i) }}</span></span
                >
                @if (v.n > 1) {
                  <span class="qp-stk">+{{ v.n - 1 }} בצ׳אט</span>
                }
                <div style="flex:1"></div>
                <button
                  class="qp-okb"
                  [title]="v.n > 1 ? 'סמן את כל הצ׳אט כנראה' : 'סמן כנראה'"
                  (click)="$event.stopPropagation(); seenAll(g)"
                >
                  <svg
                    st-icon
                    name="check"
                    [size]="14"
                  ></svg
                  >{{ v.n > 1 ? 'סמן הכול' : 'נראה' }}
                </button>
              </div>
            </div>
          </div>
        }
      }
    </ng-template>
    <ng-template
      #hcardT
      let-g
    >
      @if (cardModel(g); as v) {
        @let sn = $any(seenMap()[v.i.id] || {});
        @if (c().dense) {
          <div
            [attr.data-k]="'h' + v.k"
            class="qp-dc qp-hc"
            [class.on]="isSel(g)"
            (click)="open(g)"
          >
            <div class="qp-dc-t">
              <b>{{ name(v.i.sender) }}</b>
              <div style="flex:1"></div>
              <span class="qp-time"
                ><span
                  class="qp-sb"
                  [title]="'סומן כנראה ע״י ' + byName(sn.by) + ' · ' + sn.at"
                  ><svg
                    st-icon
                    name="check"
                    [size]="12"
                  ></svg
                  ><span class="qp-ent-t">{{ byName(sn.by) }} · {{ sn.at }}</span></span
                ></span
              >
              <button
                class="qp-okb"
                title="החזר לתור"
                (click)="$event.stopPropagation(); store.dispatch({ type: 'Q_UNSEEN', id: v.i.id })"
              >
                <svg
                  st-icon
                  name="queue"
                  [size]="14"
                ></svg>
              </button>
            </div>
            <div
              class="qp-dc-s"
              dir="auto"
            >
              <st-qp-mark
                [text]="msgText(v.m)"
                [w]="v.i.hit"
              />
            </div>
          </div>
        } @else {
          <div
            [attr.data-k]="'h' + v.k"
            class="qp-card qp-hc"
            [class.on]="isSel(g)"
            (click)="open(g)"
          >
            <div class="qp-card-h">
              <div
                st-avatar
                [name]="name(v.i.sender)"
                [letter]="name(v.i.sender)[0]"
                [color]="v.c.color"
                [size]="24"
              ></div>
              <div class="qp-hn">
                <b
                  ><st-pname
                    [id]="v.i.sender"
                    [noMenu]="true"
                /></b>
                @if (v.c.type === 'group') {
                  <span>{{ v.c.title }}</span>
                }
              </div>
              <span
                class="qp-time"
                title="זמן שליחה"
                >{{ TZ(v.i.sent) }}</span
              >
            </div>
            <div
              class="qp-big"
              dir="auto"
            >
              <st-qp-mark
                [text]="msgText(v.m)"
                [w]="v.i.hit"
              />
            </div>
            <div class="qp-card-f">
              <span
                class="qp-sb"
                [title]="'סומן כנראה ע״י ' + byName(sn.by) + ' · ' + sn.at"
                ><svg
                  st-icon
                  name="check"
                  [size]="12"
                ></svg
                ><span class="qp-ent-t">{{ byName(sn.by) }} · {{ sn.at }}</span></span
              >
              <div style="flex:1"></div>
              <button
                class="qp-okb"
                title="החזר לתור"
                (click)="$event.stopPropagation(); store.dispatch({ type: 'Q_UNSEEN', id: v.i.id })"
              >
                <svg
                  st-icon
                  name="queue"
                  [size]="14"
                ></svg
                >החזר לתור
              </button>
            </div>
          </div>
        }
      }
    </ng-template>`,
})
export class QueueBoardComponent implements AfterViewInit, OnDestroy {
  readonly store = inject(AppStore);
  readonly TZ = TZ;
  min = Math.min;
  name = qpName;
  msgText = qpMsgText;
  entry = STQ.entry;
  entryFull = STQ.entryFull;
  byName = STQ.byName;
  owner = STQ.owner;
  private boardEl = viewChild<ElementRef<HTMLElement>>('board');
  readonly c = signal<QCfg>({
    order: [],
    col: {},
    hideEmpty: false,
    dense: false,
    grouped: true,
    sort: {},
    ...readLS<any>(QP_LS, {}),
  });
  readonly sortLoad = signal<Record<string, boolean>>({});
  readonly over = signal<string | null>(null);
  readonly dragging = signal<string | null>(null);
  readonly viewOpen = signal(false);
  readonly tick = signal(0);
  tabSwap: string | null = null;
  private drag: string | null = null;
  private sortT: Record<string, any> = {};
  private iv: any;
  private wheelOff: (() => void) | null = null;

  readonly seenMap = computed(() => this.store.st().qSeen || {});
  readonly qs = computed(() => STQ.active(this.store.st() as any));
  readonly order = computed(() => {
    const o = this.c().order,
      qs = this.qs();
    return [...o.filter((id) => qs.some((q) => q.id === id)), ...qs.map((q) => q.id).filter((id) => !o.includes(id))];
  });
  readonly cols = computed(() => {
    const qs = this.qs(),
      cfg = this.c();
    return this.order()
      .map((id) => qs.find((q) => q.id === id)!)
      .filter((q) => !(cfg.hideEmpty && !this.pendOf(q.id).length));
  });
  readonly pnl = computed(() => {
    const p = this.store.st().qPanel,
      cfg = this.c();
    return p && this.cols().some((q) => q.id === p.q && !cfg.col[q.id]) && D.chats.some((x) => x.id === p.c) ? p : null;
  });
  qLoad = () => skelOwner('qboard', 'init', 1100);

  constructor() {
    effect(() => {
      const f = this.store.st().qFocus,
        p = this.pnl(),
        t = (f && f.q) || (p && p.q);
      if (t)
        untracked(() =>
          requestAnimationFrame(() => {
            this.center(t);
            requestAnimationFrame(() => this.center(t));
          }),
        );
    });
  }
  ngAfterViewInit(): void {
    this.iv = setInterval(() => this.tick.update((n) => n + 1), 60000);
    this.bindWheel();
  }
  ngOnDestroy(): void {
    clearInterval(this.iv);
    this.wheelOff?.();
    Object.values(this.sortT).forEach(clearTimeout);
  }

  setCfg(p: Partial<QCfg> | ((c: QCfg) => Partial<QCfg>)): void {
    this.c.update((c) => {
      const n = { ...c, ...(typeof p === 'function' ? p(c) : p) };
      writeLS(QP_LS, n);
      return n;
    });
  }
  setSort(qid: string, v: string): void {
    this.setCfg((c) => ({ sort: { ...c.sort, [qid]: v } }));
    clearTimeout(this.sortT[qid]);
    this.sortLoad.update((m) => ({ ...m, [qid]: true }));
    this.sortT[qid] = setTimeout(() => this.sortLoad.update((m) => ({ ...m, [qid]: false })), 700);
  }
  setCol(qid: string, v: boolean): void {
    this.setCfg((c) => ({ col: { ...c.col, [qid]: v } }));
    if (v && this.pnl()?.q === qid) this.store.dispatch({ type: 'SET', qPanel: null });
  }
  setH(qid: string, v: boolean): void {
    this.tabSwap = qid;
    this.setCfg((c) => ({ hist: { ...(c.hist || {}), [qid]: v } }));
  }

  pendOf(qid: string): any[] {
    return STQ.pend(this.store.st() as any, qid);
  }
  histOf(q: any): QGroupRow[] {
    const seen = this.seenMap();
    return STQ.itemsOf(q)
      .filter((i: any) => seen[i.id])
      .sort((a: any, b: any) => (seen[b.id].at || '').localeCompare(seen[a.id].at || '') || b.key.localeCompare(a.key))
      .map((i: any) => ({ q: q.id, c: i.chatId, items: [i] }));
  }
  groups(qid: string): QGroupRow[] {
    const cfg = this.c(),
      items = this.pendOf(qid)
        .slice()
        .sort((a, b) => b.key.localeCompare(a.key));
    let G: QGroupRow[];
    if (cfg.grouped) {
      const m: Record<string, QGroupRow> = {};
      G = [];
      items.forEach((i) => {
        if (!m[i.chatId]) {
          m[i.chatId] = { q: qid, c: i.chatId, items: [] };
          G.push(m[i.chatId]);
        }
        m[i.chatId].items.push(i);
      });
    } else G = items.map((i) => ({ q: qid, c: i.chatId, items: [i] }));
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
  cardModel(g: QGroupRow): any {
    const c: any = D.chats.find((x) => x.id === g.c);
    if (!c) return null;
    const i = g.items[0],
      m = c.days.flatMap((d: any) => d.msgs || []).find((x: any) => x.id === i.msgId) || {};
    return { c, i, m, n: g.items.length, k: g.q + g.c + i.id };
  }
  isSel(g: QGroupRow): boolean {
    const p = this.pnl();
    return !!p && p.q === g.q && p.c === g.c;
  }
  open(g: QGroupRow): void {
    if (!this.isSel(g)) this.store.dispatch({ type: 'SET', qPanel: { q: g.q, c: g.c } });
  }
  seenAll(g: QGroupRow): void {
    this.store.dispatch({ type: 'Q_SEEN', ids: g.items.map((i) => i.id) });
  }

  private center(qid: string): void {
    const bd = this.boardEl()?.nativeElement,
      col = bd && bd.querySelector('[data-qcol="' + qid + '"]');
    if (!bd || !col) return;
    const a = col.getBoundingClientRect(),
      b = bd.getBoundingClientRect();
    bd.scrollLeft += a.left + a.width / 2 - (b.left + b.width / 2);
  }
  /** wheel gesture lock: the axis chosen when a wheel gesture starts holds until the wheel idles */
  private bindWheel(): void {
    const bd = this.boardEl()?.nativeElement;
    if (!bd) return;
    let acc = 0,
      lock = 0,
      mode: string | null = null,
      lockCb: Element | null = null,
      last = 0;
    const IDLE = 220;
    const canV = (cb: Element | null, dy: number) =>
      !!cb &&
      cb.scrollHeight > cb.clientHeight + 1 &&
      (dy < 0 ? cb.scrollTop > 0 : cb.scrollTop + cb.clientHeight < cb.scrollHeight - 1);
    const h = (e: WheelEvent) => {
      const now = Date.now(),
        horiz = e.shiftKey || Math.abs(e.deltaX) > Math.abs(e.deltaY);
      const cb = (e.target as Element).closest?.('.qp-cb') || null;
      if (now - last > IDLE) {
        mode = horiz ? 'nh' : canV(cb, e.deltaY) ? 'v' : 'h';
        lockCb = cb;
      }
      last = now;
      if (mode === 'v') {
        if (horiz || cb !== lockCb || !canV(cb, e.deltaY)) e.preventDefault();
        return;
      }
      if (horiz) return;
      e.preventDefault();
      if (mode === 'nh' || bd.scrollWidth <= bd.clientWidth) return;
      const d = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? bd.clientWidth : 1);
      if (!bd.closest('.po')) {
        bd.scrollLeft -= d;
        return;
      }
      if (now < lock) return;
      acc += d;
      if (Math.abs(acc) < 24) return;
      const dir = Math.sign(acc);
      acc = 0;
      const cs = [...bd.querySelectorAll('[data-qcol]')],
        b = bd.getBoundingClientRect(),
        mid = b.left + b.width / 2;
      let i = 0,
        best = 1e9;
      cs.forEach((c, k) => {
        const r = c.getBoundingClientRect(),
          dd = Math.abs(r.left + r.width / 2 - mid);
        if (dd < best) {
          best = dd;
          i = k;
        }
      });
      const t = cs[Math.max(0, Math.min(cs.length - 1, i + dir))];
      if (!t || t === cs[i]) return;
      const r = t.getBoundingClientRect();
      lock = now + 380;
      bd.scrollBy({ left: r.left + r.width / 2 - mid, behavior: 'smooth' });
    };
    bd.addEventListener('wheel', h, { passive: false });
    this.wheelOff = () => bd.removeEventListener('wheel', h);
  }
  dragStart(e: DragEvent, id: string): void {
    this.drag = id;
    this.dragging.set(id);
    if (e.dataTransfer) {
      e.dataTransfer.effectAllowed = 'move';
      e.dataTransfer.setData('text/plain', id);
    }
  }
  dragEnd(): void {
    this.drag = null;
    this.over.set(null);
    this.dragging.set(null);
  }
  bdOver(e: DragEvent): void {
    if (!this.drag) return;
    e.preventDefault();
    const bd = this.boardEl()!.nativeElement,
      cs = [...bd.querySelectorAll<HTMLElement>('[data-qcol]')];
    if (!cs.length) return;
    const x = e.clientX,
      rtl = getComputedStyle(bd).direction === 'rtl',
      order = this.order();
    let c = cs[0],
      best = 1e9;
    cs.forEach((el) => {
      const r = el.getBoundingClientRect(),
        d = x < r.left ? r.left - x : x > r.right ? x - r.right : 0;
      if (d < best) {
        best = d;
        c = el;
      }
    });
    const r = c.getBoundingClientRect(),
      mid = r.left + r.width / 2,
      bef = rtl ? x > mid : x < mid,
      id = c.dataset['qcol']!;
    const at = order.indexOf(id) + (bef ? 0 : 1),
      fi = order.indexOf(this.drag);
    const k = fi === at || fi + 1 === at ? null : id + (bef ? ':s' : ':e');
    if (k !== this.over()) this.over.set(k);
  }
  bdDrop(e: DragEvent): void {
    e.preventDefault();
    const from = this.drag,
      ov = this.over();
    this.dragEnd();
    if (!from || !ov) return;
    const [id, side] = ov.split(':');
    const o = this.order().filter((x) => x !== from);
    o.splice(o.indexOf(id) + (side === 'e' ? 1 : 0), 0, from);
    this.setCfg({ order: o });
  }
}

/** Molecule · top-bar queues quick menu */
@Component({
  selector: 'st-queue-menu',
  standalone: true,
  imports: [IconComponent, OutsideDirective, NgTemplateOutlet],
  changeDetection: ChangeDetectionStrategy.Default,
  styles: [':host{display:contents}'],
  template: ` <div
      class="dd qm"
      [style.top.px]="r().bottom + 6"
      [style.left.px]="left()"
      (stOutside)="maybeClose($event)"
    >
      <div class="qm-h">
        <b>תורים</b><span>{{ total() }} ממתינים</span>
      </div>
      @if (qs().length) {
        <div class="qm-l scroll">
          @if (mine().length) {
            <div class="qm-g">שלי</div>
            @for (q of mine(); track q.id) {
              <ng-container *ngTemplateOutlet="row; context: { $implicit: q }" />
            }
          }
          @if (team().length) {
            <div class="qm-g">של הצוות</div>
            @for (q of team(); track q.id) {
              <ng-container *ngTemplateOutlet="row; context: { $implicit: q }" />
            }
          }
        </div>
      } @else {
        <div class="qm-e">אין תורים פעילים. מפעילים תור על חיפוש שמור בפרופיל.</div>
      }
      <div class="qm-f">
        <button
          class="pri"
          (click)="go(null)"
        >
          פתח עמוד תורים
        </button>
        <button (click)="store.dispatch({ type: 'SET', page: 'profile' }); closed.emit()">
          <svg
            st-icon
            name="plus"
            [size]="14"
          ></svg
          >תור חדש
        </button>
      </div>
    </div>
    <ng-template
      #row
      let-q
    >
      @let n = pendN(q.id);
      <button
        class="qm-r"
        [class.zero]="!n"
        (click)="go(q.id)"
      >
        <i [style.background]="q.col"></i><span class="qm-nm">{{ q.name }}</span
        ><b>{{ n }}</b>
      </button>
    </ng-template>`,
})
export class QueueMenuComponent {
  readonly store = inject(AppStore);
  readonly anchor = input.required<HTMLElement>();
  readonly closed = output<void>();
  readonly r = computed(() => this.anchor().getBoundingClientRect());
  readonly left = computed(() => Math.max(8, Math.min(this.r().left, window.innerWidth - 368)));
  readonly qs = computed(() => STQ.active(this.store.st() as any));
  readonly mine = computed(() => this.qs().filter((q) => q.mine));
  readonly team = computed(() => this.qs().filter((q) => !q.mine));
  readonly total = computed(() => STQ.total(this.store.st() as any));
  pendN = (id: string) => STQ.pend(this.store.st() as any, id).length;
  go(q: string | null): void {
    this.store.dispatch({ type: 'OPEN_Q', q });
    this.closed.emit();
  }
  maybeClose(e: Event): void {
    if (!this.anchor().contains(e.target as Node)) this.closed.emit();
  }
}
