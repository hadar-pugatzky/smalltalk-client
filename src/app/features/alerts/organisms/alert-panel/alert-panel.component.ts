import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { describe } from '@core/domain/message-description.util';
import { TIME_ZONE } from '@core/domain/time-zone.util';
import { AppStore } from '@core/state/app.store';
import { ChatsStore } from '@core/state/chats.store';
import { MessagesStore } from '@core/state/messages.store';
import { Alert, AlertMatch } from '@core/types/alerts.types';
import { AppStackComponent } from '@shared/atoms/app-stack/app-stack.component';
import { AvatarComponent } from '@shared/atoms/avatar/avatar.component';
import { HighlightOrComponent } from '@shared/atoms/highlight/highlight-or.component';
import { IconComponent } from '@shared/atoms/icon/icon.component';
import { SkeletonNoteComponent } from '@shared/atoms/skeleton/skeleton-note.component';
import { PersonNameComponent } from '@shared/molecules/person-name/person-name.component';
import { ALERT_CONTEXT_MESSAGES } from '@features/alerts/consts/alert-panel.consts';
import { ALERTS_LABELS } from '@features/alerts/mapping/alerts.label-map';
import { AlertPanelRow } from '@features/alerts/types/alert-panel.types';

/** Organism · the alert's message in its chat, with the messages around it */
@Component({
  selector: 'app-alert-panel',
  standalone: true,
  imports: [
    AppStackComponent,
    AvatarComponent,
    HighlightOrComponent,
    IconComponent,
    SkeletonNoteComponent,
    PersonNameComponent,
  ],
  changeDetection: ChangeDetectionStrategy.Default,
  styleUrl: './alert-panel.component.scss',
  templateUrl: './alert-panel.component.html',
})
export class AlertPanelComponent {
  private readonly _store = inject(AppStore);
  private readonly _chatsStore = inject(ChatsStore);
  private readonly _messagesStore = inject(MessagesStore);
  public readonly $alert = input.required<Alert>({ alias: 'alert' });
  public readonly $match = input.required<AlertMatch>({ alias: 'match' });
  public readonly closed = output<void>();
  public readonly seenToggled = output<void>();
  public readonly labels = ALERTS_LABELS;
  public readonly describe = describe;
  public readonly TIME_ZONE = TIME_ZONE;
  private readonly _$body = viewChild<ElementRef<HTMLElement>>('body');
  /** how many messages show on each side */
  private readonly _$around = signal({ before: ALERT_CONTEXT_MESSAGES, after: ALERT_CONTEXT_MESSAGES });
  private readonly _$chatId = computed(() => this.$alert().chatId);
  private readonly _$messageId = computed(() => this.$match().message.id);
  public readonly $chat = computed(() => this._chatsStore.chatById(this._$chatId()) ?? null);
  private readonly _$messages = computed(() =>
    this._messagesStore.days(this._$chatId()).flatMap((day) => day.msgs.map((message) => ({ message, day: day.date }))),
  );
  /** the loaded messages to show, as positions: from `start` up to `end`, `end` left out */
  private readonly _$span = computed(() => {
    const messages = this._$messages();
    const hit = messages.findIndex(({ message }) => message.id === this._$messageId());
    const { before, after } = this._$around();
    return hit < 0
      ? { start: 0, end: 0 }
      : { start: Math.max(0, hit - before), end: Math.min(messages.length, hit + after + 1) };
  });
  public readonly $rows = computed<AlertPanelRow[]>(() => {
    const { start, end } = this._$span();
    return this._$messages()
      .slice(start, end)
      .map(({ message, day }, index, shown) => ({
        message,
        day: shown[index - 1]?.day === day ? null : day,
        isHit: message.id === this._$messageId(),
      }));
  });
  public readonly $hasBefore = computed(
    () => this.$rows().length > 0 && (this._$span().start > 0 || this._messagesStore.hasOlder(this._$chatId())),
  );
  public readonly $hasAfter = computed(
    () =>
      this.$rows().length > 0 &&
      (this._$span().end < this._$messages().length || this._messagesStore.hasNewer(this._$chatId())),
  );
  public readonly $isLoading = computed(() => this._messagesStore.isLoading(this._$chatId()));

  constructor() {
    effect(() => {
      const chatId = this._$chatId();
      const messageId = this._$messageId();
      untracked(() => void this._load(chatId, messageId));
    });
  }

  private async _load(chatId: string, messageId: string): Promise<void> {
    this._$around.set({ before: ALERT_CONTEXT_MESSAGES, after: ALERT_CONTEXT_MESSAGES });
    await this._messagesStore.open(chatId, this._store.ownerFor(chatId), messageId);
    if (this._$messageId() === messageId) {
      requestAnimationFrame(() =>
        this._$body()?.nativeElement.querySelector('.alert-message.is-hit')?.scrollIntoView({ block: 'center' }),
      );
    }
  }

  public showBefore(): void {
    this._$around.update((around) => ({ ...around, before: around.before + ALERT_CONTEXT_MESSAGES }));
    if (this._$span().start === 0) {
      void this._messagesStore.loadOlder(this._$chatId());
    }
  }

  public showAfter(): void {
    this._$around.update((around) => ({ ...around, after: around.after + ALERT_CONTEXT_MESSAGES }));
    if (this._$span().end === this._$messages().length) {
      void this._messagesStore.loadNewer(this._$chatId());
    }
  }

  public openInChat(): void {
    this._store.dispatch({
      type: 'OPEN_ALERT_MESSAGE',
      appId: this.$chat()?.appId,
      chatId: this._$chatId(),
      msgId: this._$messageId(),
    });
  }
}
