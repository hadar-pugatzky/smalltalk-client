import { Component, ChangeDetectionStrategy, inject, input } from '@angular/core';
import { AppStore } from '@core/state/app.store';

/** Atom · OR / AND switch for a multi-pick category */
@Component({
  selector: 'app-mode-seg',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.Default,
  styleUrl: './mode-seg.component.scss',
  templateUrl: './mode-seg.component.html',
})
export class ModeSegComponent {
  public readonly store = inject(AppStore);
  public readonly $cat = input.required<string>({ alias: 'cat' });
  public readonly $modes = input.required<any>({ alias: 'modes' });
  public readonly MODES = [
    ['or', 'או'],
    ['and', 'וגם'],
  ];
}
