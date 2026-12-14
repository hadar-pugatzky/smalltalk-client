import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { EVENODD, ICONS, STROKE } from '@shared/consts/icon.consts';

/** Atom · line icon. Used as an attribute on <svg> so the DOM matches the prototype: `<svg st-icon name="search" [size]="18">` */
@Component({
  selector: 'svg[st-icon]',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    viewBox: '0 0 24 24',
    'aria-hidden': 'true',
    '[attr.width]': 'size()',
    '[attr.height]': 'size()',
    '[attr.fill]': 'name() === "potion" ? null : (useStroke() ? "none" : "currentColor")',
    '[attr.stroke]': 'name() === "potion" ? null : (useStroke() ? "currentColor" : "none")',
    '[attr.stroke-width]': 'name() === "potion" ? null : (useStroke() ? 2 : 0)',
    'stroke-linecap': 'round',
    'stroke-linejoin': 'round',
  },
  template: ` @if (name() === 'potion') {
      <svg:path
        d="M8.5 5h7M10 5v5L4.6 19A1.4 1.4 0 0 0 5.8 21h12.4a1.4 1.4 0 0 0 1.2-2L14 10V5"
        fill="none"
        stroke="currentColor"
        stroke-width="1.8"
        stroke-linecap="round"
        stroke-linejoin="round"
      />
      <svg:path
        fill="currentColor"
        fill-rule="evenodd"
        d="M7.4 15q2.3-1.2 4.6 0t4.6 0L18 18.9a.7.7 0 0 1-.6 1H6.6a.7.7 0 0 1-.6-1ZM8.9 17.8a1.2 1.2 0 1 0 2.4 0a1.2 1.2 0 1 0-2.4 0ZM13.6 16.9a.6.6 0 1 0 1.2 0a.6.6 0 1 0-1.2 0Z"
      />
      <svg:circle
        cx="13.4"
        cy="2.9"
        r=".9"
        fill="currentColor"
      />
      <svg:circle
        cx="16.2"
        cy="1.6"
        r="1.2"
        fill="currentColor"
      />
    } @else {
      <svg:path
        [attr.d]="d()"
        [attr.fill-rule]="evenodd() ? 'evenodd' : null"
      />
    }`,
})
export class IconComponent {
  readonly name = input<string>('');
  readonly size = input<number>(22);
  readonly stroke = input<boolean>(false);
  readonly d = computed(() => ICONS[this.name()] || '');
  readonly useStroke = computed(() => this.stroke() || STROKE.includes(this.name()));
  readonly evenodd = computed(() => EVENODD.includes(this.name()));
}
