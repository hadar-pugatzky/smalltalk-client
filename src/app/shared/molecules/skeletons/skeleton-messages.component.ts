import { Component, ChangeDetectionStrategy, input, computed } from '@angular/core';
import { SkeletonComponent } from '@shared/atoms/skeleton/skeleton.component';
import { range } from '@core/domain/array.util';
import { SKELETON_BUBBLE } from '@shared/consts/skeletons.consts';

@Component({
  selector: 'app-skeleton-messages',
  standalone: true,
  imports: [SkeletonComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './skeleton-messages.component.scss',
  templateUrl: './skeleton-messages.component.html',
})
export class SkeletonMessagesComponent {
  public readonly $rowCount = input(7, { alias: 'rowCount' });
  public readonly $rows = computed(() => range(this.$rowCount()));
  public readonly $halfCount = computed(() => Math.ceil(this.$rowCount() / 2));
  public bubble = (index: number) => SKELETON_BUBBLE[index % SKELETON_BUBBLE.length];
}
