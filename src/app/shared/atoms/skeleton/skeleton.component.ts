import { ChangeDetectionStrategy, Component, input } from '@angular/core';

const px = (v: number | string | undefined) => (v == null ? null : typeof v === 'number' ? v + 'px' : v);

/** Atom · a shimmering placeholder block. `<span st-skel [w]="49" [h]="49" circle>` */
@Component({
  selector: 'span[st-skel]',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'sk',
    '[class.circle]': 'circle()',
    '[class.dark]': 'dark()',
    '[style.width]': 'px(w())',
    '[style.height]': 'px(h())',
    '[style.border-radius]': 'px(r())',
  },
  template: '',
})
export class SkelComponent {
  readonly w = input<number | string>();
  readonly h = input<number | string>(12);
  readonly r = input<number | string>();
  readonly circle = input(false, { transform: (v: any) => v === '' || !!v });
  readonly dark = input(false, { transform: (v: any) => v === '' || !!v });
  readonly px = px;
}

/** Atom · spinner + caption ("loading more…") */
@Component({
  selector: 'st-skel-note',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [':host{display:contents}'],
  template: `<div class="sk-note"><span class="sk-spin"></span>{{ text() }}</div>`,
})
export class SkelNoteComponent {
  readonly text = input('');
}
