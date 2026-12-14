import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { Nick, nkOn } from '@core/domain/nickname.util';

/** Molecule · small marker after a name that has a group nickname (hollow when nicknames are hidden). */
@Component({
  selector: 'st-nick-tag',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [':host{display:contents}'],
  template: `@if (on()) {
    <i
      class="nk-tag"
      [class.o]="!show()"
      [style.width.px]="size()"
      [style.height.px]="size()"
      aria-label="כינוי"
    ></i>
  }`,
})
export class NickTagComponent {
  readonly id = input<string>('');
  readonly size = input<number>(12);
  readonly on = computed(() => {
    Nick.version();
    return nkOn(this.id());
  });
  readonly show = computed(() => {
    Nick.version();
    return Nick.show;
  });
}
