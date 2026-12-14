import {
  ChangeDetectionStrategy,
  Component,
  OnDestroy,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { ssBuild, ssNavOf, ssSpan } from '@core/domain/smart-summary.util';
import { AppStore } from '@core/state/app.store';
import { IconComponent } from '@shared/atoms/icon/icon.component';
import { Chat } from '@core/models/corpus.types';

/** Organism part · one chat's digest (sentences link to their source messages) */
@Component({
  selector: 'st-ss-panel',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.Default,
  styles: [':host{display:contents}'],
  template: ` <div
    class="ss-panel"
    [class.live]="!!live()"
    (click)="$event.stopPropagation()"
  >
    @if (!ready()) {
      <ul
        class="ss-ul ss-load"
        [attr.aria-label]="'מסכם את ' + span()"
      >
        @for (w of sk; track $index) {
          <li class="ss-skli">
            @for (x of w; track $index) {
              <span
                class="sk"
                [style.width]="x + '%'"
                style="height:10px"
              ></span>
            }
          </li>
        }
      </ul>
    } @else if (!sum().sents.length) {
      <div class="ss-empty">אין פעילות ב{{ days() > 2 ? '־' : '' }}{{ span() }}</div>
    } @else {
      <ul class="ss-ul">
        @for (x of sum().sents; track $index; let i = $index) {
          <li
            [class.cur]="curS() === i"
            (click)="go(i)"
          >
            <a
              class="ss-s"
              role="button"
              tabindex="0"
              [title]="'מעבר להודעות שעליהן מבוסס המשפט (' + x.ids.length + ')'"
              (keydown.enter)="go(i)"
              >{{ x.s }}</a
            >
          </li>
        }
      </ul>
      <div class="ss-foot">{{ sum().msgs }} מקורות · {{ span() }}</div>
    }
  </div>`,
})
export class SmartSumPanelComponent implements OnDestroy {
  private store = inject(AppStore);
  readonly chat = input.required<Chat>();
  readonly days = input(1);
  readonly sk = [[94, 58], [88], [96, 44]];
  readonly ready = signal(false);
  private t: any = 0;
  readonly sum = computed(() => ssBuild(this.chat(), this.days()));
  readonly span = computed(() => ssSpan(this.days()));
  readonly live = computed(() => {
    const n = this.store.st().ssNav;
    return n && n.chatId === this.chat().id ? n : null;
  });
  readonly curS = computed(() => {
    const l = this.live();
    return l ? (l.items[l.i] as any).s : -1;
  });
  constructor() {
    effect(() => {
      const c = this.chat();
      this.days();
      const ms = 650 + ((c.id.length * 137) % 600);
      this.ready.set(false);
      clearTimeout(this.t);
      this.t = setTimeout(() => this.ready.set(true), ms);
    });
  }
  go(si: number): void {
    const n = ssNavOf(this.chat(), this.sum(), this.days());
    this.store.dispatch({ type: 'SS_GO', nav: n, i: n.items.findIndex((x) => x.s === si) });
  }
  ngOnDestroy(): void {
    clearTimeout(this.t);
  }
}

/** Molecule · smart-summary header strip above the chat list */
@Component({
  selector: 'st-ss-bar',
  standalone: true,
  imports: [IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [':host{display:contents}'],
  template: ` <div class="ss-bar">
    <span
      class="ss-bl"
      [title]="'סיכום חכם · ' + span() + ' · ← פתח · → סגור · ↑↓ מעבר בין צ׳אטים'"
      ><span class="ss-ic"
        ><svg
          st-icon
          name="spark"
          [size]="14"
        ></svg></span
      ><span class="ss-tt">סיכום חכם</span
      ><span class="ss-meta"
        ><i></i>{{ days() === 1 ? 'היום' : days() === 2 ? 'יומיים' : days() + ' ימים' }}</span
      ></span
    >
    <button
      class="ss-all"
      [class.on]="all()"
      (click)="toggleAll.emit(!all())"
    >
      {{ all() ? 'סגור הכל' : 'פתח הכל'
      }}<svg
        st-icon
        name="chevdown"
        [size]="14"
      ></svg>
    </button>
  </div>`,
})
export class SmartSumBarComponent {
  readonly days = input(1);
  readonly nOpen = input(0);
  readonly total = input(0);
  readonly toggleAll = output<boolean>();
  readonly all = computed(() => this.total() > 0 && this.nOpen() >= this.total());
  readonly span = computed(() => ssSpan(this.days()));
}

/** Molecule · in-chat navigator: steps through every source message, shows which sentence it backs */
@Component({
  selector: 'st-ss-pill',
  standalone: true,
  imports: [IconComponent],
  changeDetection: ChangeDetectionStrategy.Default,
  styles: [':host{display:contents}'],
  template: ` <div class="ss-pill">
    <div class="ssp-nav">
      <button
        title="הודעה קודמת"
        [disabled]="nav().items.length < 2"
        (click)="store.dispatch({ type: 'SS_STEP', d: -1 })"
      >
        <svg
          st-icon
          name="chevright"
          [size]="18"
        ></svg>
      </button>
      <span class="ssp-n">{{ nav().i + 1 }} / {{ nav().items.length }}</span>
      <button
        title="הודעה הבאה"
        [disabled]="nav().items.length < 2"
        (click)="store.dispatch({ type: 'SS_STEP', d: 1 })"
      >
        <svg
          st-icon
          name="chevleft"
          [size]="18"
        ></svg>
      </button>
    </div>
    <div class="ssp-b">
      <div class="ssp-h">
        <svg
          st-icon
          name="spark"
          [size]="12"
        ></svg>
        משפט {{ it().s + 1 }} מתוך {{ nav().sents.length }}<span>· מקור {{ k() + 1 }}/{{ inS().length }}</span>
      </div>
      <div class="ssp-s">{{ nav().sents[it().s] }}</div>
    </div>
    <button
      class="ssp-x"
      title="סגור ניווט סיכום"
      (click)="store.dispatch({ type: 'SS_CLOSE' })"
    >
      <svg
        st-icon
        name="close"
        [size]="15"
      ></svg>
    </button>
  </div>`,
})
export class SsNavPillComponent {
  readonly store = inject(AppStore);
  readonly nav = input.required<any>();
  readonly it = computed(() => this.nav().items[this.nav().i]);
  readonly inS = computed(() => this.nav().items.filter((x: any) => x.s === this.it().s));
  readonly k = computed(() => this.inS().findIndex((x: any) => x.id === this.it().id));
}
