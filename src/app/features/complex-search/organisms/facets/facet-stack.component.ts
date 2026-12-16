import { Component, ChangeDetectionStrategy, input } from '@angular/core';
import { FacetCategoryComponent } from './facet-category.component';
import { PeriodCategoryComponent } from './period-category.component';
import { FacetContext } from '@core/types/facets.types';

/** Organism · all facets stacked */
@Component({
  selector: 'app-facet-stack',
  standalone: true,
  imports: [FacetCategoryComponent, PeriodCategoryComponent],
  changeDetection: ChangeDetectionStrategy.Default,
  styleUrl: './facet-stack.component.scss',
  templateUrl: './facet-stack.component.html',
})
export class FacetStackComponent {
  public readonly $context = input.required<FacetContext>({ alias: 'context' });
  public readonly $terms = input<string[]>([], { alias: 'terms' });
}
