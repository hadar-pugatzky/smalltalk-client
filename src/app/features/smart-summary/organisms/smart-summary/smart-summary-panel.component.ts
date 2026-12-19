import {
  Component,
  ChangeDetectionStrategy,
  OnDestroy,
  inject,
  input,
  signal,
  computed,
  effect,
  untracked,
} from '@angular/core';
import { AppStore } from '@core/state/app.store';
import { MessagesStore } from '@core/state/messages.store';
import { PeopleStore } from '@core/state/people.store';
import { ChatSummary } from '@core/types/chat.types';
import { smartSummaryBuild, smartSummarySpan, smartSummaryNavigationOf } from '@core/domain/smart-summary.util';
import { StopClickDirective } from '@shared/atoms/stop-click/stop-click.directive';

/** Organism part · one chat's digest (sentences link to their source messages) */
@Component({
  selector: 'app-smart-summary-panel',
  imports: [StopClickDirective],
  standalone: true,
  changeDetection: ChangeDetectionStrategy.Default,
  styleUrl: './smart-summary-panel.component.scss',
  templateUrl: './smart-summary-panel.component.html',
})
export class SmartSummaryPanelComponent implements OnDestroy {
  private _store = inject(AppStore);
  private _peopleStore = inject(PeopleStore);
  public readonly $chat = input.required<ChatSummary>({ alias: 'chat' });
  public readonly $days = input(1, { alias: 'days' });
  public readonly skeleton = [[94, 58], [88], [96, 44]];
  public readonly $ready = signal(false);
  private _timer: any = 0;
  private _messagesStore = inject(MessagesStore);
  public readonly $sum = computed(() =>
    smartSummaryBuild(
      { id: this.$chat().id, days: this._messagesStore.days(this.$chat().id) },
      this.$days(),
      this._peopleStore.people(),
    ),
  );
  public readonly $span = computed(() => smartSummarySpan(this.$days()));
  public readonly $live = computed(() => {
    const summaryNavigation = this._store.$state().smartSummaryNavigation;
    return summaryNavigation && summaryNavigation.chatId === this.$chat().id ? summaryNavigation : null;
  });
  public readonly $currentSentence = computed(() => {
    const summaryNavigation = this.$live();
    return summaryNavigation ? summaryNavigation.items[summaryNavigation.index].sentenceIndex : -1;
  });
  constructor() {
    /* the summary is built from the chat's newest messages */
    effect(() => {
      const { id, owner } = this.$chat();
      untracked(() => void this._messagesStore.open(id, owner));
    });
    effect(() => {
      const chat = this.$chat();
      this.$days();
      const delay = 650 + ((chat.id.length * 137) % 600);
      this.$ready.set(false);
      clearTimeout(this._timer);
      this._timer = setTimeout(() => this.$ready.set(true), delay);
    });
  }
  public go(sentenceIndex: number): void {
    const navigation = smartSummaryNavigationOf(this.$chat(), this.$sum(), this.$days());
    this._store.dispatch({
      type: 'GO_TO_SMART_SUMMARY',
      navigation,
      index: navigation.items.findIndex((item) => item.sentenceIndex === sentenceIndex),
    });
  }
  public ngOnDestroy(): void {
    clearTimeout(this._timer);
  }
}
