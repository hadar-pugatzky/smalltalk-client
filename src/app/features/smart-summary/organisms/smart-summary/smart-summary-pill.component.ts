import { Component, ChangeDetectionStrategy, inject, input, computed } from '@angular/core';
import { IconComponent } from '@shared/atoms/icon/icon.component';
import { AppStore } from '@core/state/app.store';
import { SmartSummaryNavigation } from '@core/types/app.types';

/** Molecule · in-chat navigator: steps through every source message, shows which sentence it backs */
@Component({
  selector: 'app-smart-summary-pill',
  standalone: true,
  imports: [IconComponent],
  changeDetection: ChangeDetectionStrategy.Default,
  styleUrl: './smart-summary-pill.component.scss',
  templateUrl: './smart-summary-pill.component.html',
})
export class SmartSummaryNavigationPillComponent {
  public readonly store = inject(AppStore);
  public readonly $navigation = input.required<SmartSummaryNavigation>({ alias: 'navigation' });
  public readonly $item = computed(() => this.$navigation().items[this.$navigation().index]);
  public readonly $sameSentenceItems = computed(() =>
    this.$navigation().items.filter((item) => item.sentenceIndex === this.$item().sentenceIndex),
  );
  public readonly $itemIndex = computed(() =>
    this.$sameSentenceItems().findIndex((item) => item.id === this.$item().id),
  );
}
