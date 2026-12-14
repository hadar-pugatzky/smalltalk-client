import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

/** Atom · avatar — CSS circle with the first letter + the person's colour. `<div st-avatar [name]="p.name" [color]="p.color">` */
@Component({
  selector: '[st-avatar]',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'av',
    '[class.sq]': 'square()',
    '[style.width.px]': 'size()',
    '[style.height.px]': 'size()',
    '[style.background]': 'color()',
    '[style.font-size.px]': 'fs()',
  },
  templateUrl: './avatar.component.html',
  styleUrl: './avatar.component.scss',
})
export class AvatarComponent {
  readonly name = input<string>('');
  readonly letter = input<string>('');
  readonly color = input<string>('');
  readonly size = input<number>(49);
  readonly square = input(false, { transform: (v: any) => v === '' || !!v });
  readonly fontSize = input<number>(0);
  readonly fs = computed(() => this.fontSize() || Math.round(this.size() * 0.42));
}
