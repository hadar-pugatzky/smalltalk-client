import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  HostListener,
  OnDestroy,
  computed,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { Reads } from '@core/domain/read-receipts.util';
import { lazyLoading, range } from '@core/ui-state/skeleton-clock.util';
import { SkelComponent } from '@shared/atoms/skeleton/skeleton.component';
import { AvatarComponent } from '@shared/atoms/avatar/avatar.component';
import { PortalDirective } from '@shared/atoms/portal/portal.directive';
import { Chat } from '@core/types/corpus.types';
import { ReadRow } from '@shared/types/read-ticks.types';
import { SEEN_MS } from '@shared/consts/read-ticks.consts';

/** Atom · single / double tick glyph */
@Component({
  selector: 'svg[st-tick]',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'rt-g',
    viewBox: '0 0 20 14',
    fill: 'none',
    stroke: 'currentColor',
    'stroke-linecap': 'round',
    'stroke-linejoin': 'round',
    'aria-hidden': 'true',
    '[attr.width]': 'dbl() ? 15.5 : 14',
    '[attr.height]': 'dbl() ? 11 : 13.5',
    '[attr.stroke-width]': 'dbl() ? 1.35 : 1.6',
  },
  template: `@if (dbl()) {
      <svg:path d="M1 8 4.4 11.3 11 4.2" />
    }
    <svg:path [attr.d]="dbl() ? 'M9.2 9 11.4 11.3 18.8 3.2' : 'M2.8 7.8 6.6 11.3 15.2 3'" />`,
})
export class TickGlyphComponent {
  readonly dbl = input(false, { transform: (v: any) => v === '' || !!v });
}

/** Molecule · "read by" popover */
@Component({
  selector: 'st-read-pop',
  standalone: true,
  imports: [TickGlyphComponent, SkelComponent, AvatarComponent, PortalDirective],
  changeDetection: ChangeDetectionStrategy.Default,
  template: ` <div
    stPortal
    #el
    class="readpop"
    [style.left.px]="pos().left"
    [style.top.px]="pos().top"
    (click)="$event.stopPropagation()"
    (contextmenu)="$event.preventDefault()"
  >
    <div class="rp-head">
      <span class="rp-t"
        ><svg
          st-tick
          dbl
        ></svg>
        @if (loading()) {
          <span
            st-skel
            [w]="92"
            [h]="12"
          ></span>
        } @else {
          {{ title() }}
        }
      </span>
      @if (sub()) {
        <span class="rp-s">{{ loading() ? 'טוען את רשימת הקוראים…' : sub() }}</span>
      }
    </div>
    <div class="rp-list">
      @if (loading()) {
        @for (i of skRows(); track i) {
          <div class="rp-row rp-sk">
            <span
              st-skel
              [w]="28"
              [h]="28"
              circle
            ></span>
            <div
              class="rp-b"
              style="gap:5px"
            >
              <span
                st-skel
                [w]="[96, 74, 110][i % 3]"
                [h]="11"
              ></span
              ><span
                st-skel
                [w]="[60, 82, 52][i % 3]"
                [h]="9"
              ></span>
            </div>
            <span
              st-skel
              [w]="30"
              [h]="10"
            ></span>
          </div>
        }
      } @else {
        @for (r of rows(); track r.id) {
          <div
            class="rp-row"
            [class.me]="r.me"
          >
            <div
              st-avatar
              [name]="r.name"
              [letter]="r.letter"
              [color]="r.color"
              [size]="28"
            ></div>
            <div class="rp-b">
              <span class="rp-n"
                >{{ r.name }}
                @if (r.me) {
                  <i class="rp-you">אתה</i>
                }</span
              ><span class="rp-r">{{ r.role }}</span>
            </div>
            @if (r.time) {
              <span class="rp-time">
                @if (r.next) {
                  <i>למחרת </i>
                }
                {{ r.time }}</span
              >
            }
          </div>
        }
      }
    </div>
    @if (!loading()) {
      <ng-content />
    }
  </div>`,
})
export class ReadPopComponent implements AfterViewInit {
  readonly rect = input.required<DOMRect>();
  readonly title = input('');
  readonly sub = input('');
  readonly rows = input<ReadRow[]>([]);
  readonly loadKey = input('');
  readonly closed = output<void>();
  private el = viewChild.required<ElementRef<HTMLElement>>('el');
  readonly pos = signal({ left: -9999, top: -9999 });
  readonly loading = computed(() => lazyLoading('pop:' + (this.loadKey() || this.title()), !!this.loadKey(), 450, 500));
  readonly skRows = computed(() => range(Math.min(4, Math.max(2, this.rows().length))));
  private place = () => {
    const el = this.el().nativeElement,
      rect = this.rect(),
      r = el.getBoundingClientRect();
    let left = rect.right - r.width,
      top = rect.bottom + 8;
    if (left < 8) left = 8;
    if (left + r.width > innerWidth - 8) left = innerWidth - r.width - 8;
    if (top + r.height > innerHeight - 8) top = Math.max(8, rect.top - r.height - 8);
    this.pos.set({ left, top });
  };
  private down = (e: Event) => {
    if (!this.el().nativeElement.contains(e.target as Node)) this.closed.emit();
  };
  constructor() {
    // re-place when the content swaps from skeleton to the list
    let was: boolean | null = null;
    queueMicrotask(() => {
      window.addEventListener('mousedown', this.down, true);
      window.addEventListener('scroll', this.down, true);
    });
    const iv = setInterval(() => {
      const l = this.loading();
      if (l !== was) {
        was = l;
        requestAnimationFrame(this.place);
      }
      if (!l) clearInterval(iv);
    }, 60);
  }
  ngAfterViewInit(): void {
    requestAnimationFrame(this.place);
  }
  @HostListener('window:keydown.escape') @HostListener('window:resize') close(): void {
    this.closed.emit();
  }
  ngOnDestroy(): void {
    window.removeEventListener('mousedown', this.down, true);
    window.removeEventListener('scroll', this.down, true);
  }
}

/** Molecule · ticks on one message; counts it as seen after the bubble stays ≥50% visible for SEEN_MS. */
@Component({
  selector: 'st-read-ticks',
  standalone: true,
  imports: [TickGlyphComponent, SkelComponent, ReadPopComponent],
  changeDetection: ChangeDetectionStrategy.Default,
  styles: [':host{display:contents}'],
  template: `<span
      #anchor
      style="display:none"
    ></span>
    @if (ld()) {
      <span
        class="rt rt-sk"
        title="טוען סטטוס קריאה…"
        ><span
          st-skel
          [w]="15"
          [h]="9"
          [r]="4"
        ></span
      ></span>
    } @else if (st() === 'none') {
      <span
        class="rt rt-none"
        [title]="label()"
        ><svg st-tick></svg
      ></span>
    } @else {
      <button
        [class]="'rt rt-' + st()"
        [title]="label()"
        [attr.aria-label]="label()"
        (click)="$event.stopPropagation(); rect.set($any($event.currentTarget).getBoundingClientRect())"
      >
        <svg
          st-tick
          dbl
        ></svg>
      </button>
      @if (rect(); as r) {
        <st-read-pop
          [rect]="r"
          (closed)="rect.set(null)"
          [loadKey]="'m:' + chatId() + ':' + msgId()"
          [title]="'נקרא על ידי ' + list().length"
          sub="לפי שעת הקריאה"
          [rows]="rows()"
        />
      }
    }`,
})
export class ReadTicksComponent implements AfterViewInit, OnDestroy {
  readonly chatId = input.required<string>();
  readonly msgId = input.required<string>();
  readonly time = input<string>('');
  readonly rect = signal<DOMRect | null>(null);
  private anchor = viewChild.required<ElementRef<HTMLElement>>('anchor');
  private io: IntersectionObserver | null = null;
  private t: any = null;
  readonly ld = computed(() => lazyLoading('m:' + this.chatId() + ':' + this.msgId()));
  readonly list = computed(() => {
    Reads.version();
    return Reads.forMsg(this.chatId(), this.msgId());
  });
  readonly st = computed(() => {
    const l = this.list();
    return !l.length ? 'none' : l.some((r) => r.id === 'me') ? 'me' : 'others';
  });
  readonly label = computed(() => {
    const s = this.st(),
      n = this.list().length;
    return s === 'none'
      ? 'אף אחד לא קרא את ההודעה עדיין'
      : s === 'me'
        ? `נקרא על ידך ועוד ${n - 1} · לחץ לפירוט`
        : `נקרא על ידי ${n} · לחץ לפירוט`;
  });
  readonly rows = computed<ReadRow[]>(() =>
    this.list().map((r) => {
      const a = Reads.byId[r.id],
        t = Reads.readTime(this.time(), r.off);
      return { ...a, time: t.time, next: t.next };
    }),
  );
  private vz = () => {
    if (document.hidden) this.stop();
  };
  private stop() {
    clearTimeout(this.t);
    this.t = null;
  }
  ngAfterViewInit(): void {
    const a = this.anchor().nativeElement;
    const el = a.closest('.bubble') || (a.parentElement && a.parentElement.parentElement);
    if (!el || typeof IntersectionObserver === 'undefined') return;
    this.io = new IntersectionObserver(
      (es) => {
        const e = es[es.length - 1];
        const vis = e.isIntersecting && (e.intersectionRatio >= 0.5 || e.intersectionRect.height >= innerHeight * 0.4);
        if (vis && !document.hidden) {
          if (!this.t)
            this.t = setTimeout(() => {
              this.t = null;
              Reads.markSeen(this.chatId(), this.msgId());
              this.io?.disconnect();
            }, SEEN_MS);
        } else this.stop();
      },
      { threshold: [0, 0.25, 0.5, 0.75, 1] },
    );
    this.io.observe(el);
    document.addEventListener('visibilitychange', this.vz);
  }
  ngOnDestroy(): void {
    this.stop();
    this.io?.disconnect();
    document.removeEventListener('visibilitychange', this.vz);
  }
}

/** Molecule · ticks on a chat row (all messages in the date range) */
@Component({
  selector: 'st-chat-read-ticks',
  standalone: true,
  imports: [TickGlyphComponent, SkelComponent, ReadPopComponent],
  changeDetection: ChangeDetectionStrategy.Default,
  styles: [':host{display:contents}'],
  template: ` @if (ld()) {
      <span
        class="rt rt-sk"
        title="טוען סטטוס קריאה…"
        ><span
          st-skel
          [w]="15"
          [h]="9"
          [r]="4"
        ></span
      ></span>
    } @else if (st() === 'none') {
      <span
        class="rt rt-none"
        [title]="label()"
        ><svg st-tick></svg
      ></span>
    } @else {
      <button
        [class]="'rt rt-' + st()"
        [title]="label()"
        [attr.aria-label]="label()"
        (click)="$event.stopPropagation(); rect.set($any($event.currentTarget).getBoundingClientRect())"
      >
        <svg
          st-tick
          dbl
        ></svg>
      </button>
      @if (rect(); as r) {
        <st-read-pop
          [rect]="r"
          (closed)="rect.set(null)"
          [loadKey]="'c:' + chat().id"
          [title]="'נקרא על ידי ' + ids().length"
          [sub]="'כל ' + n() + ' ההודעות בטווח התאריכים'"
          [rows]="rows()"
        />
      }
    }`,
})
export class ChatReadTicksComponent {
  readonly chat = input.required<Chat>();
  readonly rect = signal<DOMRect | null>(null);
  readonly ld = computed(() => lazyLoading('c:' + this.chat().id));
  readonly ids = computed(() => {
    Reads.version();
    return Reads.chatReaders(this.chat());
  });
  readonly n = computed(() => Reads.chatMsgIds(this.chat()).length);
  readonly st = computed(() => {
    const ids = this.ids();
    return !ids.length ? 'none' : ids.includes('me') ? 'me' : 'others';
  });
  readonly label = computed(() => {
    const s = this.st();
    return s === 'none'
      ? 'אף אחד לא קרא את כל ההודעות בטווח התאריכים'
      : s === 'me'
        ? 'קראת את כל ההודעות בטווח · לחץ לפירוט'
        : `${this.ids().length} קראו את כל ההודעות בטווח · לחץ לפירוט`;
  });
  readonly rows = computed<ReadRow[]>(() => this.ids().map((id) => Reads.byId[id] as any));
}
