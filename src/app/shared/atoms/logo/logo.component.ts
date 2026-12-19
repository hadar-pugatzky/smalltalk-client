import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { LogoFace } from '@shared/types/logo.types';

/** Atom · the SmallTalk mark: a round speech bubble (short pointed tail bottom-left) with an "s", in a thick white border. Used as an attribute on <svg>: `<svg app-logo [size]="32">`. With `face` the "s" turns into eyes; `--pupil-x` / `--pupil-y` on the host aim them. */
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
  public readonly $face = input<LogoFace>('letter', { alias: 'face' });
}
