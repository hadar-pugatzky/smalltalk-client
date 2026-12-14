import { Component, ChangeDetectionStrategy, inject, input, signal, computed } from '@angular/core';
import { IconComponent } from '@shared/atoms/icon/icon.component';
import { AvatarComponent } from '@shared/atoms/avatar/avatar.component';
import { FormsModule } from '@angular/forms';
import { ModeSegComponent } from './mode-seg.component';
import { AppStore } from '@core/state/app.store';
import { Facet, FacetCtx } from '@core/types/facets.types';
import { ATT_BY } from '@core/domain/facets.util';

/** Molecule · one facet category (header + its control) */
@Component({
  selector: 'st-facet-cat',
  standalone: true,
  imports: [IconComponent, AvatarComponent, FormsModule, ModeSegComponent],
  changeDetection: ChangeDetectionStrategy.Default,
  styleUrl: './facet-cat.component.scss',
  templateUrl: './facet-cat.component.html',
})
export class FacetCatComponent {
  readonly store = inject(AppStore);
  readonly cat = input.required<Facet>();
  readonly ctx = input.required<FacetCtx>();
  readonly terms = input<string[]>([]);
  readonly bare = input(false);
  readonly look = signal('');
  readonly picked = computed<string[]>(() => this.ctx().filters[this.cat().id] || []);
  readonly entries = computed<any[]>(() => this.ctx().counts[this.cat().id] || []);
  readonly peopleRows = computed(() => {
    const t = this.look().trim().toLowerCase(),
      c = this.cat();
    return t
      ? this.entries().filter((e) => (c.label_for(e.id) + ' ' + (c.sub_for?.(e.id) || '')).toLowerCase().includes(t))
      : this.entries();
  });
  private top = computed(() => Math.max(1, this.entries().length ? this.entries()[0].n : 1));
  barW = (n: number) => Math.max(4, Math.round((100 * n) / this.top()));
  termIx = (id: string) => {
    const i = this.terms().indexOf(id);
    return i < 0 ? 0 : i;
  };
  att = (id: string) => ATT_BY[id] || { icon: 'file', label: id };
  toggle(v: string): void {
    this.store.dispatch({ type: 'TOGGLE_CXF', cat: this.cat().id, value: v });
  }
}
