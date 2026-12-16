import { Component, ChangeDetectionStrategy, inject, input, computed } from '@angular/core';
import { IconComponent } from '@shared/atoms/icon/icon.component';
import { FormsModule } from '@angular/forms';
import { AppStore } from '@core/state/app.store';
import { FacetCtx } from '@core/types/facets.types';
import { fmtD, periodActive, presetPeriod } from '@core/domain/facets.util';
import { setPeriod } from './facets.util';

/** Molecule · period range + presets */
@Component({
  selector: 'app-period-cat',
  standalone: true,
  imports: [IconComponent, FormsModule],
  changeDetection: ChangeDetectionStrategy.Default,
  styleUrl: './period-cat.component.scss',
  templateUrl: './period-cat.component.html',
})
export class PeriodCatComponent {
  public readonly store = inject(AppStore);
  public readonly $ctx = input.required<FacetCtx>({ alias: 'ctx' });
  public readonly $bare = input(false, { alias: 'bare' });
  public fmtD = fmtD;
  public readonly $on = computed(() => periodActive(this.$ctx().per));
  public set(patch: any): void {
    setPeriod(this.store, this.$ctx(), patch);
  }
  public preset(n: number): void {
    this.store.dispatch({ type: 'SET_CXPERIOD', period: presetPeriod(n) });
  }
}
