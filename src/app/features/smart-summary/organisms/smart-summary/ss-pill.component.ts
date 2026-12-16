import { Component, ChangeDetectionStrategy, inject, input, computed } from '@angular/core';
import { IconComponent } from '@shared/atoms/icon/icon.component';
import { AppStore } from '@core/state/app.store';

/** Molecule · in-chat navigator: steps through every source message, shows which sentence it backs */
@Component({
  selector: 'app-ss-pill',
  standalone: true,
  imports: [IconComponent],
  changeDetection: ChangeDetectionStrategy.Default,
  styleUrl: './ss-pill.component.scss',
  templateUrl: './ss-pill.component.html',
})
export class SsNavPillComponent {
  public readonly store = inject(AppStore);
  public readonly $nav = input.required<any>({ alias: 'nav' });
  public readonly $it = computed(() => this.$nav().items[this.$nav().i]);
  public readonly $inS = computed(() => this.$nav().items.filter((x: any) => x.s === this.$it().s));
  public readonly $k = computed(() => this.$inS().findIndex((x: any) => x.id === this.$it().id));
}
