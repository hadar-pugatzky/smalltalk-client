import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/** Atom · the SmallTalk mark: a round speech bubble (short pointed tail bottom-left) with an "s", in a thick white border. Used as an attribute on <svg>: `<svg app-logo [size]="32">` */
@Component({
  selector: 'svg[app-logo]',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    viewBox: '-1 -1 26 26',
    'aria-hidden': 'true',
    '[attr.width]': '$size()',
    '[attr.height]': '$size()',
  },
  templateUrl: './logo.component.html',
  styleUrl: './logo.component.scss',
})
export class LogoComponent {
  public readonly $size = input<number>(32, { alias: 'size' });
}
