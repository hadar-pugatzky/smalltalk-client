import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { EVENODD, ICONS, STROKE } from '@shared/consts/icon.consts';

/** Atom · line icon. Used as an attribute on <svg> so the DOM matches the prototype: `<svg app-icon name="search" [size]="18">` */
@Component({
  selector: 'svg[app-icon]',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    viewBox: '0 0 24 24',
    'aria-hidden': 'true',
    '[attr.width]': '$size()',
    '[attr.height]': '$size()',
    '[attr.fill]': '$name() === "potion" ? null : ($useStroke() ? "none" : "currentColor")',
    '[attr.stroke]': '$name() === "potion" ? null : ($useStroke() ? "currentColor" : "none")',
    '[attr.stroke-width]': '$name() === "potion" ? null : ($useStroke() ? 2 : 0)',
    'stroke-linecap': 'round',
    'stroke-linejoin': 'round',
  },
  templateUrl: './icon.component.html',
  styleUrl: './icon.component.scss',
})
export class IconComponent {
  public readonly $name = input<string>('', { alias: 'name' });
  public readonly $size = input<number>(22, { alias: 'size' });
  public readonly $stroke = input<boolean>(false, { alias: 'stroke' });
  public readonly $path = computed(() => ICONS[this.$name()] || '');
  public readonly $useStroke = computed(() => this.$stroke() || STROKE.includes(this.$name()));
  public readonly $evenodd = computed(() => EVENODD.includes(this.$name()));
}
