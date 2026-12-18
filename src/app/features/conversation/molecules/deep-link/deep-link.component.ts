import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { copyText } from '@core/domain/query.engine';
import { AppStore } from '@core/state/app.store';
import { SearchStore } from '@core/state/search.store';
import { IconComponent } from '@shared/atoms/icon/icon.component';
import { Chat } from '@core/types/chat.types';

/** Molecule · deep-link bar under the conversation (the message in the centre + active searches) */
@Component({
  selector: 'app-deep-link',
  standalone: true,
  imports: [IconComponent],
  changeDetection: ChangeDetectionStrategy.Default,
  styleUrl: './deep-link.component.scss',
  templateUrl: './deep-link.component.html',
})
export class DeepLinkComponent {
  private _store = inject(AppStore);
  private _searchStore = inject(SearchStore);
  public readonly $chat = input.required<Chat>({ alias: 'chat' });
  public readonly $state = computed(() => this._store.$state());
  public readonly $message = computed(
    () =>
      /* the first message, once the chat's messages have loaded */
      this.$state().deepLinkMessageId || this.$chat().days[0]?.msgs[0]?.id || '',
  );
  public readonly $segments = computed(() =>
    `smalltalk://${this.$chat().app.id}/${this.$chat().id}/${this.$message()}`.split('/'),
  );
  public readonly $parts = computed(() => {
    const appState = this.$state(),
      listSearch = this._searchStore.combinedSearchText(),
      chatSearch = this._searchStore.chatSearchText(),
      parts: any[] = [];
    if (this._store.$complexSearchRun()) {
      const match = /[#&]q=([^&]+)/.exec(location.hash || '');
      if (match) {
        parts.push(['q', match[1], true]);
      }
    }
    if (appState.subjectId) {
      parts.push(['u', appState.subjectId]);
    }
    if (appState.usersSearch) {
      parts.push(['us', appState.usersSearch]);
    }
    if (listSearch) {
      parts.push(['ls', listSearch]);
    }
    if (appState.chatSearchOpen && chatSearch) {
      parts.push(['cs', chatSearch]);
    }
    return parts;
  });
  public copy(): void {
    const appState = this.$state(),
      parts = this.$parts();
    const queryString = parts
      .map((part) => part[0] + '=' + (part[2] ? part[1] : encodeURIComponent(part[1])))
      .join('&');
    const share =
      location.origin +
      location.pathname +
      location.search +
      '#' +
      ['app=' + encodeURIComponent(appState.appId), 'c=' + this.$chat().id, 'm=' + this.$message()]
        .concat(queryString ? [queryString] : [])
        .join('&');
    copyText(share);
    this._store.dispatch({
      type: 'TOAST',
      text: parts.length ? 'הקישור הועתק · כולל ההודעה והחיפושים הפעילים' : 'הקישור להודעה הנוכחית הועתק',
      icon: 'link',
    });
  }
}
