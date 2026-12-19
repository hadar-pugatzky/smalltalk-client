import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/** Atom · the "SmallTalk" wordmark, set in Poppins Medium. Each letter is its own element, so the logo guide can roll over them. `<app-wordmark [size]="22" />` */
@Component({
  selector: 'app-wordmark',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    role: 'img',
    'aria-label': 'SmallTalk',
    '[style.font-size.px]': '$size()',
  },
  templateUrl: './wordmark.component.html',
  styleUrl: './wordmark.component.scss',
})
export class WordmarkComponent {
  public readonly letters = [...'SmallTalk'];
  public readonly $size = input<number>(22, { alias: 'size' });
}
