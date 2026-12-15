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
  public readonly store = inject(AppStore);
  public readonly ctx = input.required<FacetCtx>();
  public readonly LIST = LIST_FACETS;
  public fmtD = fmtD;
  public readonly periodOn = computed(() => periodActive(this.ctx().per));
  public clearPeriod(): void {
    setPeriod(this.store, this.ctx(), { from: '', to: '' });
  }
}
