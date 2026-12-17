import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  OnDestroy,
  computed,
  inject,
  input,
  signal,
} from '@angular/core';
import { UsersStore } from '@core/state/users.store';
import { Nickname, nicknameOn } from '@core/domain/nickname.util';
import { openNameMenu } from '@core/domain/name-menu.util';
import { NicknameTagComponent } from '../nickname-tag/nickname-tag.component';
import { PortalDirective } from '@shared/atoms/portal/portal.directive';

/** Molecule · a person's display name: nickname tag, hover tooltip with the original name, right-click name menu. */
@Component({
  selector: 'app-person-name',
  standalone: true,
  imports: [NicknameTagComponent, PortalDirective],
  changeDetection: ChangeDetectionStrategy.Default,
  styleUrl: './person-name.component.scss',
  templateUrl: './person-name.component.html',
})
export class PersonNameComponent implements OnDestroy {
  private readonly _usersStore = inject(UsersStore);
  public readonly $personId = input<string>('', { alias: 'personId' });
  public readonly $text = input<string | null>(null, { alias: 'text' });
  public readonly $classes = input<string>('', { alias: 'className' });
  public readonly $extra = input<any>(null, { alias: 'extra' });
  public readonly $tagSize = input<number>(12, { alias: 'tagSize' });
  public readonly $noMenu = input(false, { alias: 'noMenu', transform: (value: any) => value === '' || !!value });

  public readonly $tip = signal<DOMRect | null>(null);
  public readonly $position = signal({ left: -9999, top: -9999 });
  private _timer: any = 0;
  private _host = inject(ElementRef);

  public label(): string {
    Nickname.version();
    if (this.$text() != null) {
      return this.$text()!;
    }
    const person: any = this._usersStore.userOrPerson(this.$personId());
    return person ? person.name : this.$personId();
  }
  public show = () => Nickname.show;
  public record = () => Nickname.record(this.$personId());
  public original = () => Nickname.originalName(this.$personId());
  public by = () => {
    const nicknameRecord = this.record();
    return !nicknameRecord
      ? ''
      : nicknameRecord.setBy === Nickname.me.id
        ? 'על ידך'
        : 'ע״י ' + Nickname.member(nicknameRecord.setBy).name;
  };
  public when = () => {
    const nicknameRecord = this.record();
    return nicknameRecord ? Nickname.when(nicknameRecord.setAt) : '';
  };

  public enter(event: MouseEvent): void {
    if (!nicknameOn(this.$personId())) {
      return;
    }
    const target = event.currentTarget as HTMLElement;
    clearTimeout(this._timer);
    this._timer = setTimeout(() => {
      const rect = target.getBoundingClientRect();
      this.$tip.set(rect);
      requestAnimationFrame(() => {
        const element = document.querySelector('body > .nickname-tooltip') as HTMLElement;
        if (!element) {
          return;
        }
        const width = element.offsetWidth,
          height = element.offsetHeight;
        /* flip above the name when there is no room below */
        const top = rect.bottom + 6 + height > innerHeight - 8 ? rect.top - height - 6 : rect.bottom + 6;
        const left = Math.min(Math.max(8, rect.left + rect.width / 2 - width / 2), innerWidth - width - 8);
        this.$position.set({ left, top });
      });
    }, 400);
  }
  public leave(): void {
    clearTimeout(this._timer);
    this.$tip.set(null);
    this.$position.set({ left: -9999, top: -9999 });
  }
  public menu(event: MouseEvent): void {
    if (this.$noMenu()) {
      return;
    }
    this.leave();
    openNameMenu(event, this.$personId(), this.$extra());
  }
  public ngOnDestroy(): void {
    clearTimeout(this._timer);
  }
}
