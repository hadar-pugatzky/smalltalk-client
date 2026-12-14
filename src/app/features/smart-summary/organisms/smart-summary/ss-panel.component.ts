import { Component, ChangeDetectionStrategy, OnDestroy, inject, input, signal, computed, effect } from '@angular/core';
import { AppStore } from '@core/state/app.store';
import { Chat } from '@core/types/corpus.types';
import { ssBuild, ssSpan, ssNavOf } from '@core/domain/smart-summary.util';

/** Organism part · one chat's digest (sentences link to their source messages) */
@Component({
  selector: 'st-ss-panel',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.Default,
  styleUrl: './ss-panel.component.scss',
  templateUrl: './ss-panel.component.html',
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
