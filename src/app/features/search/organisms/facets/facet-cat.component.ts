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
  public readonly store = inject(AppStore);
  public readonly cat = input.required<Facet>();
  public readonly ctx = input.required<FacetCtx>();
  public readonly terms = input<string[]>([]);
  public readonly bare = input(false);
  public readonly look = signal('');
  public readonly picked = computed<string[]>(() => this.ctx().filters[this.cat().id] || []);
  public readonly entries = computed<any[]>(() => this.ctx().counts[this.cat().id] || []);
  public readonly peopleRows = computed(() => {
    const t = this.look().trim().toLowerCase(),
      c = this.cat();
    return t
      ? this.entries().filter((e) => (c.label_for(e.id) + ' ' + (c.sub_for?.(e.id) || '')).toLowerCase().includes(t))
      : this.entries();
  });
  private _top = computed(() => Math.max(1, this.entries().length ? this.entries()[0].n : 1));
  public barW = (n: number) => Math.max(4, Math.round((100 * n) / this._top()));
  public termIx = (id: string) => {
    const i = this.terms().indexOf(id);
    return i < 0 ? 0 : i;
  };
  public att = (id: string) => ATT_BY[id] || { icon: 'file', label: id };
  public toggle(v: string): void {
    this.store.dispatch({ type: 'TOGGLE_CXF', cat: this.cat().id, value: v });
  }
}
