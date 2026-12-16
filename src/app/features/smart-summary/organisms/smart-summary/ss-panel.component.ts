import { Component, ChangeDetectionStrategy, OnDestroy, inject, input, signal, computed, effect } from '@angular/core';
import { AppStore } from '@core/state/app.store';
import { Chat } from '@core/types/corpus.types';
import { ssBuild, ssSpan, ssNavOf } from '@core/domain/smart-summary.util';
import { StopClickDirective } from '@shared/atoms/stop-click/stop-click.directive';

/** Organism part · one chat's digest (sentences link to their source messages) */
@Component({
  selector: 'app-ss-panel',
  imports: [StopClickDirective],
  standalone: true,
  changeDetection: ChangeDetectionStrategy.Default,
  styleUrl: './ss-panel.component.scss',
  templateUrl: './ss-panel.component.html',
})
export class SmartSumPanelComponent implements OnDestroy {
  private _store = inject(AppStore);
  public readonly $chat = input.required<Chat>({ alias: 'chat' });
  public readonly $days = input(1, { alias: 'days' });
  public readonly sk = [[94, 58], [88], [96, 44]];
  public readonly $ready = signal(false);
  private _t: any = 0;
  public readonly $sum = computed(() => ssBuild(this.$chat(), this.$days()));
  public readonly $span = computed(() => ssSpan(this.$days()));
  public readonly $live = computed(() => {
    const n = this._store.$st().ssNav;
    return n && n.chatId === this.$chat().id ? n : null;
  });
  public readonly $curS = computed(() => {
    const l = this.$live();
    return l ? (l.items[l.i] as any).s : -1;
  });
  constructor() {
    effect(() => {
      const c = this.$chat();
      this.$days();
      const ms = 650 + ((c.id.length * 137) % 600);
      this.$ready.set(false);
      clearTimeout(this._t);
      this._t = setTimeout(() => this.$ready.set(true), ms);
    });
  }
  public go(si: number): void {
    const n = ssNavOf(this.$chat(), this.$sum(), this.$days());
    this._store.dispatch({ type: 'SS_GO', nav: n, i: n.items.findIndex((x) => x.s === si) });
  }
  public ngOnDestroy(): void {
    clearTimeout(this._t);
  }
}
