import { range } from '@core/domain/array.util';
import {
  Component,
  ChangeDetectionStrategy,
  inject,
  input,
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
import { AppStore } from '@core/state/app.store';
import { D, TZ } from '@core/data/corpus.db';
import { qpMsgText, STQ } from '@core/domain/queues.model';
import { QP_N } from '@features/queues/consts/queue-board.consts';

/** Molecule · context panel: the queue's hits inside one chat, with surrounding messages */
@Component({
  selector: 'app-qp-panel',
  standalone: true,
  imports: [IconComponent, AvatarComponent, PersonNameComponent, OutsideDirective, QpMarkComponent],
  changeDetection: ChangeDetectionStrategy.Default,
  styleUrl: './qp-panel.component.scss',
  templateUrl: './qp-panel.component.html',
})
export class QpPanelComponent {
  public readonly store = inject(AppStore);
  public readonly D = D;
  public readonly TZ = TZ;
  public readonly $qid = input.required<string>({ alias: 'qid' });
  public readonly $chatId = input.required<string>({ alias: 'chatId' });
  private _$body = viewChild<ElementRef<HTMLElement>>('body');
  public readonly $tr = signal<string | null>(null);
  public readonly $trOpen = signal(false);
  public readonly $ext = signal<Record<string, { b: number; a: number; g: Record<number, 1> }>>({});
  public msgText = qpMsgText;
  public byName = STQ.byName;
  public entry = STQ.entry;
  public entryFull = STQ.entryFull;
  public readonly $chat = computed<any>(() => D.chats.find((x) => x.id === this.$chatId()) || null);
  public readonly $queue = computed<any>(() => this.store.$st().queues.find((x: any) => x.id === this.$qid()) || null);
  public readonly $key = computed(() => this.$qid() + '|' + this.$chatId());
  public readonly $M = computed(() => {
    const c = this.$chat();
    return c ? c.days.flatMap((d: any) => (d.msgs || []).map((m: any) => ({ m, day: d.date }))) : [];
  });
  public readonly $seen = computed(() => this.store.$st().qSeen || {});
  public readonly $items = computed(() => {
    const q = this.$queue();
    return q ? STQ.itemsOf(q).filter((i: any) => i.chatId === this.$chatId()) : [];
  });
  public readonly $byMsg = computed(() => Object.fromEntries(this.$items().map((i: any) => [i.msgId, i])));
  public readonly $pend = computed(() => this.$items().filter((i: any) => !this.$seen()[i.id]));
  public readonly $pendIds = computed(() => this.$pend().map((i: any) => i.id));
  public readonly $foreign = computed(() => this.$M().some((x: any) => x.m.tr));
  public readonly $others = computed(() => {
    const o: Record<string, any[]> = {};
    STQ.active(this.store.$st() as any).forEach((q) => {
      if (q.id !== this.$qid()) {
        STQ.itemsOf(q).forEach((i: any) => {
          if (i.chatId === this.$chatId()) {
            (o[i.msgId] = o[i.msgId] || []).push(q);
          }
        });
      }
    });
    return o;
  });
  public readonly $rows = computed(() => {
    const M = this.$M(),
      bm = this.$byMsg(),
      cx = this.$ext()[this.$key()] || { b: 0, a: 0, g: {} };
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
        if (l && (r[0] <= l[1] + 1 || (cx.g as any)[r[0]])) {
          l[1] = Math.max(l[1], r[1]);
        } else {
          out.push(r.slice());
        }
      });
    }
    const rows: any[] = [];
    if (out.length && out[0][0] > 0) {
      rows.push({ t: 'more-b', k: 'mb', n: Math.min(5, out[0][0]) });
    }
    /* a day header goes in front of the first message of each day */
    out.reduce<string | null>((prevDay, r, ri) => {
      if (ri) {
        rows.push({ t: 'gap', k: 'g' + ri, n: r[0] - out[ri - 1][1] - 1, s0: r[0] });
      }
      return range(r[0], r[1] + 1).reduce<string | null>((day, i) => {
        if (M[i].day !== day) {
          rows.push({ t: 'day', k: 'd' + i, day: M[i].day });
        }
        rows.push({ t: 'msg', k: M[i].m.id, m: M[i].m });
        return M[i].day;
      }, prevDay);
    }, null);
    const last = out.length ? out[out.length - 1][1] : M.length - 1;
    if (last < M.length - 1) {
      rows.push({ t: 'more-a', k: 'ma', n: Math.min(5, M.length - 1 - last) });
    }
    return rows;
  });
  constructor() {
    effect(() => {
      this.$key();
      untracked(() =>
        requestAnimationFrame(() => {
          const b = this._$body()?.nativeElement,
            h =
              b && ((b.querySelector('.qp-pm.hit:not(.done)') || b.querySelector('.qp-pm.hit')) as HTMLElement | null);
          if (b && h) {
            b.scrollTop = h.offsetTop - b.offsetTop - 90;
          }
        }),
      );
    });
  }
  private _cx() {
    return this.$ext()[this.$key()] || { b: 0, a: 0, g: {} };
  }
  public upd(k: 'a' | 'b'): void {
    const v = this._cx();
    this.$ext.update((e) => ({ ...e, [this.$key()]: { ...v, [k]: v[k] + 1 } }));
  }
  public openGap(s0: number): void {
    const v = this._cx();
    this.$ext.update((e) => ({ ...e, [this.$key()]: { ...v, g: { ...v.g, [s0]: 1 } } }));
  }
  public openInChat(): void {
    const P = this.$pend(),
      it = this.$items();
    this.store.dispatch({ type: 'OPEN_Q_MSG', chatId: this.$chatId(), msgId: (P[0] || it[0] || {}).msgId });
  }
}
