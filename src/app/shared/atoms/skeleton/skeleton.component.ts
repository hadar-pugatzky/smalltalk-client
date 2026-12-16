import { Component, ChangeDetectionStrategy, input } from '@angular/core';

const toPixels = (value: number | string | undefined) =>
  value == null ? null : typeof value === 'number' ? value + 'px' : value;

/** Atom · a shimmering placeholder block. `<span app-skel [w]="49" [h]="49" circle>` */
@Component({
  selector: 'span[app-skeleton]',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'skeleton',
    '[class.circle]': '$circle()',
    '[class.dark]': '$dark()',
    '[style.width]': 'pixels($width())',
    '[style.height]': 'pixels($height())',
    '[style.border-radius]': 'pixels($radius())',
  },
  templateUrl: './skeleton.component.html',
  styleUrl: './skeleton.component.scss',
})
export class SkeletonComponent {
  public readonly $width = input<number | string>(undefined, { alias: 'width' });
  public readonly $height = input<number | string>(12, { alias: 'height' });
  public readonly $radius = input<number | string>(undefined, { alias: 'radius' });
  public readonly $circle = input(false, { alias: 'circle', transform: (value: any) => value === '' || !!value });
  public readonly $dark = input(false, { alias: 'dark', transform: (value: any) => value === '' || !!value });
  public readonly pixels = toPixels;
}
