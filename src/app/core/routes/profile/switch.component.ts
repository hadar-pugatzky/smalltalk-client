import { Component, ChangeDetectionStrategy, input, output } from '@angular/core';

/** Atom · on/off switch */
@Component({
  selector: 'st-switch',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.Default,
  styleUrl: './switch.component.scss',
  templateUrl: './switch.component.html',
})
export class SwitchComponent {
  readonly on = input(false);
  readonly label = input('');
  readonly change = output<boolean>();
}
