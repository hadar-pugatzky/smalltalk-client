import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { Nickname, nicknameOn } from '@core/domain/nickname.util';

/** Molecule · small marker after a name that has a group nickname (hollow when nicknames are hidden). */
@Component({
  selector: 'app-nickname-tag',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './nickname-tag.component.scss',
  templateUrl: './nickname-tag.component.html',
})
export class NicknameTagComponent {
  public readonly $personId = input<string>('', { alias: 'personId' });
  public readonly $size = input<number>(12, { alias: 'size' });
  public readonly $on = computed(() => {
    Nickname.version();
    return nicknameOn(this.$personId());
  });
  public readonly $show = computed(() => {
    Nickname.version();
    return Nickname.show;
  });
}
