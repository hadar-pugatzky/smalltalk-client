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
  public readonly on = input(false);
  public readonly label = input('');
  public readonly change = output<boolean>();
}
