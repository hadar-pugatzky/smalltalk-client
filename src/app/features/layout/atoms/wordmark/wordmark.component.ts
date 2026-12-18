import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/** Atom · the "SmallTalk" wordmark, set in Poppins Medium. `<app-wordmark [size]="22" />` */
@Component({
  selector: 'app-wordmark',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '[style.font-size.px]': '$size()',
  },
  templateUrl: './wordmark.component.html',
  styleUrl: './wordmark.component.scss',
})
export class WordmarkComponent {
  public readonly $size = input<number>(22, { alias: 'size' });
}
