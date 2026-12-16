import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { Nick, nkOn } from '@core/domain/nickname.util';

/** Molecule · small marker after a name that has a group nickname (hollow when nicknames are hidden). */
@Component({
  selector: 'app-nick-tag',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './nick-tag.component.scss',
  templateUrl: './nick-tag.component.html',
})
export class NickTagComponent {
  public readonly $id = input<string>('', { alias: 'id' });
  public readonly $size = input<number>(12, { alias: 'size' });
  public readonly $on = computed(() => {
    Nick.version();
    return nkOn(this.$id());
  });
  public readonly $show = computed(() => {
    Nick.version();
    return Nick.show;
  });
}
