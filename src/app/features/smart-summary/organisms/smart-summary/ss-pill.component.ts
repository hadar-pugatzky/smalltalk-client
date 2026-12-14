import { Component, ChangeDetectionStrategy, inject, input, computed } from '@angular/core';
import { IconComponent } from '@shared/atoms/icon/icon.component';
import { AppStore } from '@core/state/app.store';

/** Molecule · in-chat navigator: steps through every source message, shows which sentence it backs */
@Component({
  selector: 'st-ss-pill',
  standalone: true,
  imports: [IconComponent],
  changeDetection: ChangeDetectionStrategy.Default,
  styleUrl: './ss-pill.component.scss',
  templateUrl: './ss-pill.component.html',
})
export class SsNavPillComponent {
  readonly store = inject(AppStore);
  readonly nav = input.required<any>();
  readonly it = computed(() => this.nav().items[this.nav().i]);
  readonly inS = computed(() => this.nav().items.filter((x: any) => x.s === this.it().s));
  readonly k = computed(() => this.inS().findIndex((x: any) => x.id === this.it().id));
}
