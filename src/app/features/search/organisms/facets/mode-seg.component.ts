import { Component, ChangeDetectionStrategy, inject, input } from '@angular/core';
import { AppStore } from '@core/state/app.store';

/** Atom · OR / AND switch for a multi-pick category */
@Component({
  selector: 'st-mode-seg',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.Default,
  styleUrl: './mode-seg.component.scss',
  templateUrl: './mode-seg.component.html',
})
export class ModeSegComponent {
  readonly store = inject(AppStore);
  readonly cat = input.required<string>();
  readonly modes = input.required<any>();
  readonly MODES = [
    ['or', 'או'],
    ['and', 'וגם'],
  ];
}
