import { Component, ChangeDetectionStrategy, inject, input, computed } from '@angular/core';
import { IconComponent } from '@shared/atoms/icon/icon.component';
import { AppStore } from '@core/state/app.store';
import { FacetCtx } from '@core/types/facets.types';
import { LIST_FACETS, fmtD, periodActive } from '@core/domain/facets.util';
import { setPeriod } from './facets.util';

/** Molecule · active-filter pills */
@Component({
  selector: 'st-facet-tags',
  standalone: true,
  imports: [IconComponent],
  changeDetection: ChangeDetectionStrategy.Default,
  styleUrl: './facet-tags.component.scss',
  templateUrl: './facet-tags.component.html',
})
export class FacetTagsComponent {
  readonly store = inject(AppStore);
  readonly ctx = input.required<FacetCtx>();
  readonly LIST = LIST_FACETS;
  fmtD = fmtD;
  readonly periodOn = computed(() => periodActive(this.ctx().per));
  clearPeriod(): void {
    setPeriod(this.store, this.ctx(), { from: '', to: '' });
  }
}
