import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { D, TZ } from '@core/data/corpus.db';
import { Nick, nkOn } from '@core/domain/nickname.util';
import { IconComponent } from '@shared/atoms/icon/icon.component';
import { AvatarComponent } from '@shared/atoms/avatar/avatar.component';
import { HighlightComponent } from '@shared/atoms/highlight/highlight.component';
import { NickTagComponent } from '@shared/molecules/nick-tag/nick-tag.component';
import { ChatReadTicksComponent } from '@shared/molecules/read-ticks/chat-read-ticks.component';
import { Chat } from '@core/types/corpus.types';

/** Molecule · one chat in the chat list (pin, read ticks, smart-summary toggle) */
@Component({
  selector: 'app-chat-row',
  standalone: true,
  imports: [IconComponent, AvatarComponent, HighlightComponent, NickTagComponent, ChatReadTicksComponent],
  changeDetection: ChangeDetectionStrategy.Default,
  styleUrl: './chat-row.component.scss',
  templateUrl: './chat-row.component.html',
})
export class ChatRowComponent {
  public readonly $chat = input.required<Chat>({ alias: 'chat' });
  public readonly $active = input(false, { alias: 'active' });
  public readonly $query = input('', { alias: 'query' });
  public readonly $pinned = input(false, { alias: 'pinned' });
  public readonly $pinnable = input(true, { alias: 'pinnable' });
  public readonly $ssOn = input(false, { alias: 'ssOn' });
  public readonly $ssOpen = input(false, { alias: 'ssOpen' });
  public readonly pick = output<void>();
  public readonly togglePin = output<void>();
  public onCtx(e: MouseEvent): void {
    if (this.$pinnable()) {
      e.preventDefault();
      this.togglePin.emit();
    }
  }
  public readonly ssToggle = output<void>();
  public readonly TZ = TZ;
  public readonly $peer = computed(() => Nick.dmPeer(this.$chat()));
  public ttl(): string {
    Nick.version();
    const pe = this.$peer();
    return pe && nkOn(pe) && Nick.show ? (D.P[pe] as any).baseName : this.$chat().title;
  }
}
