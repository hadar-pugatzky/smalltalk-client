import { Component, ChangeDetectionStrategy, inject, input, signal, computed } from '@angular/core';
import { IconComponent } from '@shared/atoms/icon/icon.component';
import { AvatarComponent } from '@shared/atoms/avatar/avatar.component';
import { FormsModule } from '@angular/forms';
import { ModeSegmentComponent } from './mode-segment.component';
import { AppStore } from '@core/state/app.store';
import { Facet, FacetContext } from '@core/types/facets.types';
import { ATTACHMENT_BY } from '@core/domain/facets.util';

/** Molecule · one facet category (header + its control) */
@Component({
  selector: 'app-facet-category',
  standalone: true,
  imports: [IconComponent, AvatarComponent, FormsModule, ModeSegmentComponent],
  changeDetection: ChangeDetectionStrategy.Default,
  styleUrl: './facet-category.component.scss',
  templateUrl: './facet-category.component.html',
})
export class FacetCategoryComponent {
  public readonly store = inject(AppStore);
  public readonly $category = input.required<Facet>({ alias: 'category' });
  public readonly $context = input.required<FacetContext>({ alias: 'context' });
  public readonly $terms = input<string[]>([], { alias: 'terms' });
  public readonly $bare = input(false, { alias: 'bare' });
  public readonly $searchTerm = signal('');
  public readonly $picked = computed<string[]>(() => this.$context().filters[this.$category().id] || []);
  public readonly $entries = computed<any[]>(() => this.$context().counts[this.$category().id] || []);
  public readonly $peopleRows = computed(() => {
    const searchTerm = this.$searchTerm().trim().toLowerCase(),
      facet = this.$category();
    return searchTerm
      ? this.$entries().filter((entry) =>
          (facet.labelFor(entry.id) + ' ' + (facet.subtitleFor?.(entry.id) || '')).toLowerCase().includes(searchTerm),
        )
      : this.$entries();
  });
  private _$top = computed(() => Math.max(1, this.$entries().length ? this.$entries()[0].count : 1));
  public barWidth = (count: number) => Math.max(4, Math.round((100 * count) / this._$top()));
  public termIndex = (id: string) => {
    const index = this.$terms().indexOf(id);
    return index < 0 ? 0 : index;
  };
  public attachment = (id: string) => ATTACHMENT_BY[id] || { icon: 'file', label: id };
  public toggle(value: string): void {
    this.store.dispatch({ type: 'TOGGLE_COMPLEX_SEARCH_FILTER', category: this.$category().id, value: value });
  }
}
