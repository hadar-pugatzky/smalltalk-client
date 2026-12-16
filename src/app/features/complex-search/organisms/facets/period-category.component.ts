import { Component, ChangeDetectionStrategy, inject, input, computed } from '@angular/core';
import { IconComponent } from '@shared/atoms/icon/icon.component';
import { FormsModule } from '@angular/forms';
import { AppStore } from '@core/state/app.store';
import { FacetContext } from '@core/types/facets.types';
import { formatDate, periodActive, presetPeriod } from '@core/domain/facets.util';
import { setPeriod } from './facets.util';

/** Molecule · period range + presets */
@Component({
  selector: 'app-period-category',
  standalone: true,
  imports: [IconComponent, FormsModule],
  changeDetection: ChangeDetectionStrategy.Default,
  styleUrl: './period-category.component.scss',
  templateUrl: './period-category.component.html',
})
export class PeriodCategoryComponent {
  public readonly store = inject(AppStore);
  public readonly $context = input.required<FacetContext>({ alias: 'context' });
  public readonly $bare = input(false, { alias: 'bare' });
  public formatDate = formatDate;
  public readonly $on = computed(() => periodActive(this.$context().period));
  public set(patch: any): void {
    setPeriod(this.store, this.$context(), patch);
  }
  public preset(days: number): void {
    this.store.dispatch({ type: 'SET_COMPLEX_SEARCH_PERIOD', period: presetPeriod(days) });
  }
}
