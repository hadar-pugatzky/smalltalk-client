import { Component, ChangeDetectionStrategy, input, output, computed } from '@angular/core';
import { IconComponent } from '@shared/atoms/icon/icon.component';
import { RAIL_CLS } from '@features/search/consts/facets.consts';

/** Atom · collapsed rail for a pane (always mounted, hidden when the pane is open) */
@Component({
  selector: 'st-pane-rail',
  standalone: true,
  imports: [IconComponent],
  changeDetection: ChangeDetectionStrategy.Default,
  styleUrl: './pane-rail.component.scss',
  templateUrl: './pane-rail.component.html',
})
export class PaneRailComponent {
  readonly kind = input('res');
  readonly n = input(0);
  readonly label = input('');
  readonly icon = input('panel');
  readonly hidden = input(false);
  readonly pick = output<void>();
  readonly cls = computed(() => RAIL_CLS[this.kind()] || 'cxr-rail');
}
