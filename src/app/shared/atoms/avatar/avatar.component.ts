import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

/** Atom · avatar — CSS circle with the first letter + the person's colour. `<div app-avatar [name]="p.name" [color]="p.color">` */
@Component({
  selector: '[app-avatar]',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'av',
    '[class.square]': '$square()',
    '[style.width.px]': '$size()',
    '[style.height.px]': '$size()',
    '[style.background]': '$color()',
    '[style.font-size.px]': '$resolvedFontSize()',
  },
  templateUrl: './avatar.component.html',
  styleUrl: './avatar.component.scss',
})
export class AvatarComponent {
  public readonly $name = input<string>('', { alias: 'name' });
  public readonly $letter = input<string>('', { alias: 'letter' });
  public readonly $color = input<string>('', { alias: 'color' });
  public readonly $size = input<number>(49, { alias: 'size' });
  public readonly $square = input(false, { alias: 'square', transform: (value: any) => value === '' || !!value });
  public readonly $fontSize = input<number>(0, { alias: 'fontSize' });
  public readonly $resolvedFontSize = computed(() => this.$fontSize() || Math.round(this.$size() * 0.42));
}
