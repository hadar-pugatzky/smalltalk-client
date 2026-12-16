import { Component, ChangeDetectionStrategy, input, output, computed } from '@angular/core';
import { IconComponent } from '@shared/atoms/icon/icon.component';
import { AtVListComponent, AtInfinite } from '../virtual-list/virtual-list.component';
import { CapMarkComponent } from './cap-mark.component';
import { Capsule } from '@core/types/capsules.types';
import { AtInfView } from '@shared/types/virtual-list.types';

/** Molecule · dropdown list of capsules matching the name typed after `#` */
@Component({
  selector: 'app-cap-suggest',
  standalone: true,
  imports: [IconComponent, AtVListComponent, CapMarkComponent],
  changeDetection: ChangeDetectionStrategy.Default,
  styleUrl: './cap-suggest.component.scss',
  templateUrl: './cap-suggest.component.html',
})
export class CapSuggestComponent {
  public readonly $q = input('', { alias: 'q' });
  public readonly $items = input<Capsule[]>([], { alias: 'items' });
  public readonly $loading = input(false, { alias: 'loading' });
  public readonly $active = input(0, { alias: 'active' });
  public readonly $cls = input('', { alias: 'className' });
  public readonly activeChange = output<number>();
  public readonly pick = output<Capsule>();
  public readonly $qShown = computed(() => (this.$q() || '').replace(/_/g, ' '));
  private _inf = new AtInfinite<Capsule>(
    () => this.$items(),
    () => (this.$q() || '') + '|' + this.$items().length + '|' + (this.$items()[0] ? this.$items()[0].id : ''),
    12,
  );
  public readonly $view = computed<AtInfView<Capsule>>(() => {
    const base = {
      items: this._inf.$items(),
      total: this._inf.$total(),
      loading: this._inf.$loading(),
      more: this._inf.$more(),
      loadMore: () => this._inf.loadMore(),
    };
    return this.$loading() ? { ...base, items: [], total: Math.max(base.total, 6), loading: true, more: false } : base;
  });
}
