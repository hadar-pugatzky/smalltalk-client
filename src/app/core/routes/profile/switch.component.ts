import { Component, ChangeDetectionStrategy, input, output } from '@angular/core';

/** Atom · on/off switch */
@Component({
  selector: 'app-switch',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.Default,
  styleUrl: './switch.component.scss',
  templateUrl: './switch.component.html',
})
export class SwitchComponent {
  public readonly $on = input(false, { alias: 'on' });
  public readonly $label = input('', { alias: 'label' });
  public readonly change = output<boolean>();
}
