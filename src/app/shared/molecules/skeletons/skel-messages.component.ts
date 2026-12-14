import { Component, ChangeDetectionStrategy, input, computed } from '@angular/core';
import { SkelComponent } from '@shared/atoms/skeleton/skeleton.component';
import { range } from '@core/ui-state/skeleton-clock.util';
import { SK_BUB } from '@shared/consts/skeletons.consts';

@Component({
  selector: 'st-skel-messages',
  standalone: true,
  imports: [SkelComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './skel-messages.component.scss',
  templateUrl: './skel-messages.component.html',
})
export class SkelMessagesComponent {
  readonly n = input(7);
  readonly rows = computed(() => range(this.n()));
  readonly half = computed(() => Math.ceil(this.n() / 2));
  bub = (i: number) => SK_BUB[i % SK_BUB.length];
}
