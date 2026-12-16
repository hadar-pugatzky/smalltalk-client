import { Component, ChangeDetectionStrategy, input } from '@angular/core';

const px = (v: number | string | undefined) => (v == null ? null : typeof v === 'number' ? v + 'px' : v);

/** Atom · a shimmering placeholder block. `<span app-skel [w]="49" [h]="49" circle>` */
@Component({
  selector: 'span[app-skel]',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'sk',
    '[class.circle]': '$circle()',
    '[class.dark]': '$dark()',
    '[style.width]': 'px($w())',
    '[style.height]': 'px($h())',
    '[style.border-radius]': 'px($r())',
  },
  templateUrl: './skeleton.component.html',
  styleUrl: './skeleton.component.scss',
})
export class SkelComponent {
  public readonly $w = input<number | string>(undefined, { alias: 'w' });
  public readonly $h = input<number | string>(12, { alias: 'h' });
  public readonly $r = input<number | string>(undefined, { alias: 'r' });
  public readonly $circle = input(false, { alias: 'circle', transform: (v: any) => v === '' || !!v });
  public readonly $dark = input(false, { alias: 'dark', transform: (v: any) => v === '' || !!v });
  public readonly px = px;
}
