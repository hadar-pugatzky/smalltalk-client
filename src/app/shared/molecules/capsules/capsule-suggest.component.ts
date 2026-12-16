import { Component, ChangeDetectionStrategy, input, output, computed } from '@angular/core';
import { IconComponent } from '@shared/atoms/icon/icon.component';
import { AtVirtualListComponent, AtInfinite } from '../virtual-list/virtual-list.component';
import { CapsuleMarkComponent } from './capsule-mark.component';
import { Capsule } from '@core/types/capsules.types';
import { AtInfiniteView } from '@shared/types/virtual-list.types';

/** Molecule · dropdown list of capsules matching the name typed after `#` */
@Component({
  selector: 'app-capsule-suggest',
  standalone: true,
  imports: [IconComponent, AtVirtualListComponent, CapsuleMarkComponent],
  changeDetection: ChangeDetectionStrategy.Default,
  styleUrl: './capsule-suggest.component.scss',
  templateUrl: './capsule-suggest.component.html',
})
export class CapsuleSuggestComponent {
  public readonly $searchTerm = input('', { alias: 'searchTerm' });
  public readonly $items = input<Capsule[]>([], { alias: 'items' });
  public readonly $loading = input(false, { alias: 'loading' });
  public readonly $active = input(0, { alias: 'active' });
  public readonly $classes = input('', { alias: 'className' });
  public readonly activeChange = output<number>();
  public readonly pick = output<Capsule>();
  public readonly $searchTermShown = computed(() => (this.$searchTerm() || '').replace(/_/g, ' '));
  private _infinite = new AtInfinite<Capsule>(
    () => this.$items(),
    () => (this.$searchTerm() || '') + '|' + this.$items().length + '|' + (this.$items()[0] ? this.$items()[0].id : ''),
    12,
  );
  public readonly $view = computed<AtInfiniteView<Capsule>>(() => {
    const base = {
      items: this._infinite.$items(),
      total: this._infinite.$total(),
      loading: this._infinite.$loading(),
      more: this._infinite.$more(),
      loadMore: () => this._infinite.loadMore(),
    };
    return this.$loading() ? { ...base, items: [], total: Math.max(base.total, 6), loading: true, more: false } : base;
  });
}
