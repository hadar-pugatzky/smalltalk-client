import { Component, ChangeDetectionStrategy, input, output, computed } from '@angular/core';
import { IconComponent } from '@shared/atoms/icon/icon.component';
import { AtVListComponent, AtInfinite } from '../virtual-list/virtual-list.component';
import { CapMarkComponent } from './cap-mark.component';
import { Capsule } from '@core/types/capsules.types';
import { AtInfView } from '@shared/types/virtual-list.types';

/** Molecule · dropdown list of capsules matching the name typed after `#` */
@Component({
  selector: 'st-cap-suggest',
  standalone: true,
  imports: [IconComponent, AtVListComponent, CapMarkComponent],
  changeDetection: ChangeDetectionStrategy.Default,
  styleUrl: './cap-suggest.component.scss',
  templateUrl: './cap-suggest.component.html',
})
export class CapSuggestComponent {
  readonly q = input('');
  readonly items = input<Capsule[]>([]);
  readonly loading = input(false);
  readonly active = input(0);
  readonly cls = input('', { alias: 'className' });
  readonly activeChange = output<number>();
  readonly pick = output<Capsule>();
  readonly qShown = computed(() => (this.q() || '').replace(/_/g, ' '));
  private inf = new AtInfinite<Capsule>(
    () => this.items(),
    () => (this.q() || '') + '|' + this.items().length + '|' + (this.items()[0] ? this.items()[0].id : ''),
    12,
  );
  readonly view = computed<AtInfView<Capsule>>(() => {
    const base = {
      items: this.inf.items(),
      total: this.inf.total(),
      loading: this.inf.loading(),
      more: this.inf.more(),
      loadMore: () => this.inf.loadMore(),
    };
    return this.loading() ? { ...base, items: [], total: Math.max(base.total, 6), loading: true, more: false } : base;
  });
}
