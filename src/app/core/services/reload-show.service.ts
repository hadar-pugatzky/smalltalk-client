import { Injectable, computed, inject, signal } from '@angular/core';
import { AppStore } from '../state/app.store';
import { ChatsStore } from '../state/chats.store';
import { MessagesStore } from '../state/messages.store';
import { ScopeChatsStore } from '../state/scope-chats.store';
import { UsersStore } from '../state/users.store';

/** The page was opened by reloading the tab (the browser's reload, or `ReloadShowService.reloadPage`). */
function isReloadNavigation(): boolean {
  const [navigation] = performance.getEntriesByType('navigation') as PerformanceNavigationTiming[];
  return navigation?.type === 'reload';
}

/**
 * What the reload show (`features/layout/organisms/reload-show`) needs from the rest of the app. After the tab is reloaded (by the
 * browser, or by a click on the side nav's logo) the logo goes to the middle and the apps fall into it while the page loads again.
 */
@Injectable({ providedIn: 'root' })
export class ReloadShowService {
  private readonly _appStore = inject(AppStore);
  private readonly _chatsStore = inject(ChatsStore);
  private readonly _usersStore = inject(UsersStore);
  private readonly _scopeChatsStore = inject(ScopeChatsStore);
  private readonly _messagesStore = inject(MessagesStore);

  /** the logo left its place in the side nav; on from the start after a reload, so the logo guide waits for it */
  public readonly $isPlaying = signal(isReloadNavigation() && !matchMedia('(prefers-reduced-motion: reduce)').matches);

  /** Nothing the page shows is still loading: the lists, and the messages of the open chat. */
  public readonly $isLoaded = computed(() => {
    const isListLoading = [
      this._chatsStore.callState(),
      this._usersStore.callState(),
      this._scopeChatsStore.callState(),
    ].some((callState) => callState === 'loading');
    const chatId = this._appStore.$state().activeChat;
    const isChatReady = !chatId || (!!this._messagesStore.threads()[chatId] && !this._messagesStore.isLoading(chatId));
    return !isListLoading && isChatReady;
  });

  /** Reloads the tab, so everything loads again and the show plays; first the state reaches the URL (`AppStore`'s hash effect). */
  public reloadPage(): void {
    requestAnimationFrame(() => requestAnimationFrame(() => location.reload()));
  }
}
