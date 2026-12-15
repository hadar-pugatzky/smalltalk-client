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
  public readonly name = input<string>('');
  public readonly letter = input<string>('');
  public readonly color = input<string>('');
  public readonly size = input<number>(49);
  public readonly square = input(false, { transform: (v: any) => v === '' || !!v });
  public readonly fontSize = input<number>(0);
  public readonly fs = computed(() => this.fontSize() || Math.round(this.size() * 0.42));
}
