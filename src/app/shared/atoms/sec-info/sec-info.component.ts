import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { IconComponent } from '../icon/icon.component';

/** Atom · small (i) with a hover tip, used in section headers */
@Component({
  selector: 'st-sec-info',
  standalone: true,
  imports: [IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [':host{display:contents}'],
  template: `<span
    class="sec-info"
    tabindex="0"
    [attr.aria-label]="tip()"
    ><svg
      st-icon
      name="info"
      [size]="13"
    ></svg
    ><span class="sec-tip">{{ tip() }}</span></span
  >`,
})
export class SecInfoComponent {
  readonly tip = input('');
}
