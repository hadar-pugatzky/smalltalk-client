import { Component, ChangeDetectionStrategy, input } from '@angular/core';

/** Atom · single / double tick glyph */
@Component({
  selector: 'svg[app-tick]',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'read-ticks-glyph',
    viewBox: '0 0 20 14',
    fill: 'none',
    stroke: 'currentColor',
    'stroke-linecap': 'round',
    'stroke-linejoin': 'round',
    'aria-hidden': 'true',
    '[attr.width]': '$double() ? 15.5 : 14',
    '[attr.height]': '$double() ? 11 : 13.5',
    '[attr.stroke-width]': '$double() ? 1.35 : 1.6',
  },
  templateUrl: './tick-glyph.component.html',
  styleUrl: './tick-glyph.component.scss',
})
export class TickGlyphComponent {
  public readonly $double = input(false, { alias: 'double', transform: (value: any) => value === '' || !!value });
}
