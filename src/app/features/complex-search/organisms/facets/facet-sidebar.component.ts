import { Component, ChangeDetectionStrategy, inject, output, computed } from '@angular/core';
import { IconComponent } from '@shared/atoms/icon/icon.component';
import { SkeletonComponent } from '@shared/atoms/skeleton/skeleton.component';
import { SkeletonFacetsComponent } from '@shared/molecules/skeletons/skeleton-facets.component';
import { FacetStackComponent } from './facet-stack.component';
import { AppStore } from '@core/state/app.store';
import { facetContext, emptyFilters, emptyModes } from '@core/domain/facets.util';
import { skeletonFollow } from '@core/ui-state/skeleton-clock.util';
import { SKELETON_MILLISECONDS } from '@core/consts/skeleton-clock.consts';

/** Organism · results-filter sidebar column */
@Component({
  selector: 'app-facet-sidebar',
  standalone: true,
  imports: [IconComponent, SkeletonComponent, SkeletonFacetsComponent, FacetStackComponent],
  changeDetection: ChangeDetectionStrategy.Default,
  styleUrl: './facet-sidebar.component.scss',
  templateUrl: './facet-sidebar.component.html',
})
export class FacetSidebarComponent {
  public readonly store = inject(AppStore);
  public readonly apply = output<void>();
  public readonly $terms = computed<string[]>(() => this.store.$state().complexSearchRun?.terms || []);
  public readonly $results = computed<any[]>(() => this.store.$state().complexSearchRun?.results || []);
  public readonly $context = computed(() => {
    const appState = this.store.$state();
    return facetContext(
      this.$results(),
      appState.complexSearchFilters || emptyFilters(),
      appState.complexSearchModes || emptyModes(),
      this.$terms(),
    );
  });
  public loading = () => skeletonFollow('complexSearch', SKELETON_MILLISECONDS.complexSearch);
}
