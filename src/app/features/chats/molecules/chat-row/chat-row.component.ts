import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { D, TZ } from '@core/data/corpus.db';
import { Nick, nkOn } from '@core/domain/nickname.util';
import { IconComponent } from '@shared/atoms/icon/icon.component';
import { AvatarComponent } from '@shared/atoms/avatar/avatar.component';
import { HighlightComponent } from '@shared/atoms/highlight/highlight.component';
import { NickTagComponent } from '@shared/molecules/nick-tag/nick-tag.component';
import { ChatReadTicksComponent } from '@shared/molecules/read-ticks/read-ticks.component';
import { Chat } from '@core/models/corpus.types';

/** Molecule · one chat in the chat list (pin, read ticks, smart-summary toggle) */
@Component({
  selector: 'st-chat-row',
  standalone: true,
  imports: [IconComponent, AvatarComponent, HighlightComponent, NickTagComponent, ChatReadTicksComponent],
  changeDetection: ChangeDetectionStrategy.Default,
  styles: [':host{display:contents}'],
  template: ` <div
    [attr.data-chat-id]="chat().id"
    class="chat-row"
    [class.active]="active()"
    [class.pinned]="pinned()"
    [class.ss-open]="ssOpen()"
    (click)="pick.emit()"
    (contextmenu)="onCtx($event)"
  >
    <span class="av-rt"
      ><div
        st-avatar
        [name]="chat().title"
        [letter]="chat().letter"
        [color]="chat().color"
        [size]="49"
      ></div>
      <st-chat-read-ticks [chat]="chat()"
    /></span>
    <div class="meta">
      <div class="line1">
        <span class="title">
          @if (query()) {
            <st-hl
              [text]="ttl()"
              [query]="query()"
            />
          } @else {
            {{ ttl() }}
          }
          @if (peer()) {
            <st-nick-tag [id]="peer()!" />
          }
        </span>
        <span
          class="time"
          [class.unread]="chat().unread > 0"
          >{{ TZ(chat().time) }}</span
        >
        @if (pinnable()) {
          <button
            class="pin-btn"
            [class.on]="pinned()"
            [title]="pinned() ? 'בטל הצמדה' : 'הצמד לראש הרשימה'"
            (click)="$event.stopPropagation(); togglePin.emit()"
          >
            <svg
              st-icon
              name="pin"
              [size]="14"
            ></svg>
          </button>
        }
      </div>
      <div class="line2">
        <span
          class="src"
          [style.background]="chat().app.color"
          [title]="chat().app.name"
          >{{ chat().app.letter }}</span
        >
        <span class="preview">{{ chat().preview }}</span>
        @if (chat().unread > 0) {
          <span class="badge">{{ chat().unread }}</span>
        }
        @if (ssOn()) {
          <button
            class="ss-tg"
            [class.on]="ssOpen()"
            [title]="ssOpen() ? 'סגור סיכום (→)' : 'פתח סיכום חכם (←)'"
            (click)="$event.stopPropagation(); ssToggle.emit()"
          >
            <svg
              st-icon
              name="chevleft"
              [size]="16"
            ></svg>
          </button>
        }
      </div>
    </div>
  </div>`,
})
export class ChatRowComponent {
  readonly chat = input.required<Chat>();
  readonly active = input(false);
  readonly query = input('');
  readonly pinned = input(false);
  readonly pinnable = input(true);
  readonly ssOn = input(false);
  readonly ssOpen = input(false);
  readonly pick = output<void>();
  readonly togglePin = output<void>();
  onCtx(e: MouseEvent): void {
    if (this.pinnable()) {
      e.preventDefault();
      this.togglePin.emit();
    }
  }
  readonly ssToggle = output<void>();
  readonly TZ = TZ;
  readonly peer = computed(() => Nick.dmPeer(this.chat()));
  ttl(): string {
    Nick.version();
    const pe = this.peer();
    return pe && nkOn(pe) && Nick.show ? (D.P[pe] as any).baseName : this.chat().title;
  }
}
