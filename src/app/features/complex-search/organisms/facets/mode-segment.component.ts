import { Component, ChangeDetectionStrategy, inject, input } from '@angular/core';
import { AppStore } from '@core/state/app.store';

/** Atom · OR / AND switch for a multi-pick category */
@Component({
  selector: 'app-mode-segment',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.Default,
  styleUrl: './mode-segment.component.scss',
  templateUrl: './mode-segment.component.html',
})
export class ModeSegmentComponent {
  public readonly store = inject(AppStore);
  public readonly $category = input.required<string>({ alias: 'category' });
  public readonly $modes = input.required<any>({ alias: 'modes' });
  public readonly MODES = [
    ['or', 'או'],
    ['and', 'וגם'],
  ];
}
