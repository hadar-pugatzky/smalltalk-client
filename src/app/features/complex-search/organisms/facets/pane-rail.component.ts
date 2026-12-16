import { Component, ChangeDetectionStrategy, input, output, computed } from '@angular/core';
import { IconComponent } from '@shared/atoms/icon/icon.component';
import { RAIL_CLS } from '@features/complex-search/consts/facets.consts';

/** Atom · collapsed rail for a pane (always mounted, hidden when the pane is open) */
@Component({
  selector: 'app-pane-rail',
  standalone: true,
  imports: [IconComponent],
  changeDetection: ChangeDetectionStrategy.Default,
  styleUrl: './pane-rail.component.scss',
  templateUrl: './pane-rail.component.html',
})
export class PaneRailComponent {
  public readonly $kind = input('res', { alias: 'kind' });
  public readonly $n = input(0, { alias: 'n' });
  public readonly $label = input('', { alias: 'label' });
  public readonly $icon = input('panel', { alias: 'icon' });
  public readonly $hidden = input(false, { alias: 'hidden' });
  public readonly pick = output<void>();
  public readonly $cls = computed(() => RAIL_CLS[this.$kind()] || 'cxr-rail');
}
