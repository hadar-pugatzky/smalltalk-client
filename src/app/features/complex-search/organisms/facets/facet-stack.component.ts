import { Component, ChangeDetectionStrategy, input } from '@angular/core';
import { FacetCatComponent } from './facet-cat.component';
import { PeriodCatComponent } from './period-cat.component';
import { FacetCtx } from '@core/types/facets.types';

/** Organism · all facets stacked */
@Component({
  selector: 'app-facet-stack',
  standalone: true,
  imports: [FacetCatComponent, PeriodCatComponent],
  changeDetection: ChangeDetectionStrategy.Default,
  styleUrl: './facet-stack.component.scss',
  templateUrl: './facet-stack.component.html',
})
export class FacetStackComponent {
  public readonly $ctx = input.required<FacetCtx>({ alias: 'ctx' });
  public readonly $terms = input<string[]>([], { alias: 'terms' });
}
