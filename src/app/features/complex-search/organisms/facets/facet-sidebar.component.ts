import { Component, ChangeDetectionStrategy, inject, output, computed } from '@angular/core';
import { IconComponent } from '@shared/atoms/icon/icon.component';
import { SkelComponent } from '@shared/atoms/skeleton/skeleton.component';
import { SkelFacetsComponent } from '@shared/molecules/skeletons/skel-facets.component';
import { FacetStackComponent } from './facet-stack.component';
import { AppStore } from '@core/state/app.store';
import { facetCtx, emptyFilters, emptyModes } from '@core/domain/facets.util';
import { skelFollow } from '@core/ui-state/skeleton-clock.util';
import { SK_MS } from '@core/consts/skeleton-clock.consts';

/** Organism · results-filter sidebar column */
@Component({
  selector: 'app-facet-sidebar',
  standalone: true,
  imports: [IconComponent, SkelComponent, SkelFacetsComponent, FacetStackComponent],
  changeDetection: ChangeDetectionStrategy.Default,
  styleUrl: './facet-sidebar.component.scss',
  templateUrl: './facet-sidebar.component.html',
})
export class FacetSidebarComponent {
  public readonly store = inject(AppStore);
  public readonly apply = output<void>();
  public readonly $terms = computed<string[]>(() => this.store.$st().cxRan?.terms || []);
  public readonly $results = computed<any[]>(() => this.store.$st().cxRan?.results || []);
  public readonly $ctx = computed(() => {
    const s = this.store.$st();
    return facetCtx(this.$results(), s.cxFilters || emptyFilters(), s.cxModes || emptyModes(), this.$terms());
  });
  public loading = () => skelFollow('cx', SK_MS.cx);
}
