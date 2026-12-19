import { ChangeDetectionStrategy, Component, computed, input, output, inject } from '@angular/core';
import { PeopleStore } from '@core/state/people.store';
import { TIME_ZONE } from '@core/domain/time-zone.util';
import { Nickname, nicknameOn } from '@core/domain/nickname.util';
import { IconComponent } from '@shared/atoms/icon/icon.component';
import { AvatarComponent } from '@shared/atoms/avatar/avatar.component';
import { HighlightComponent } from '@shared/atoms/highlight/highlight.component';
import { NicknameTagComponent } from '@shared/molecules/nickname-tag/nickname-tag.component';
import { ChatReadTicksComponent } from '@shared/molecules/read-ticks/chat-read-ticks.component';
import { ChatSummary } from '@core/types/chat.types';

/** Molecule · one chat in the chat list (pin, read ticks, smart-summary toggle) */
@Component({
  selector: 'app-chat-row',
  standalone: true,
  imports: [IconComponent, AvatarComponent, HighlightComponent, NicknameTagComponent, ChatReadTicksComponent],
  changeDetection: ChangeDetectionStrategy.Default,
  styleUrl: './chat-row.component.scss',
  templateUrl: './chat-row.component.html',
})
export class ChatRowComponent {
  private readonly _peopleStore = inject(PeopleStore);
  public readonly $chat = input.required<ChatSummary>({ alias: 'chat' });
  public readonly $active = input(false, { alias: 'active' });
  public readonly $searchTerm = input('', { alias: 'searchTerm' });
  public readonly $pinned = input(false, { alias: 'pinned' });
  public readonly $pinnable = input(true, { alias: 'pinnable' });
  public readonly $smartSummaryOn = input(false, { alias: 'smartSummaryOn' });
  public readonly $smartSummaryOpen = input(false, { alias: 'smartSummaryOpen' });
  public readonly pick = output<void>();
  public readonly togglePin = output<void>();
  public onContext(event: MouseEvent): void {
    if (this.$pinnable()) {
      event.preventDefault();
      this.togglePin.emit();
    }
  }
  public readonly smartSummaryToggle = output<void>();
  public readonly TIME_ZONE = TIME_ZONE;
  public readonly $peerId = computed(() => Nickname.dmPeer(this.$chat()));
  public title(): string {
    Nickname.version();
    const peerId = this.$peerId();
    return peerId && nicknameOn(peerId) && Nickname.show
      ? (this._peopleStore.person(peerId) as any).baseName
      : this.$chat().title;
  }
}
