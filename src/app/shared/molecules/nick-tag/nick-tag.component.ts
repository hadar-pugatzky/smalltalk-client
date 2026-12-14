import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { Nick, nkOn } from '@core/domain/nickname.util';

/** Molecule · small marker after a name that has a group nickname (hollow when nicknames are hidden). */
@Component({
  selector: 'st-nick-tag',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './nick-tag.component.scss',
  templateUrl: './nick-tag.component.html',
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
