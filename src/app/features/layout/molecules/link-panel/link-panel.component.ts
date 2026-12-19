import { ChangeDetectionStrategy, Component, inject, input, output } from '@angular/core';
import { copyText } from '@core/domain/query.engine';
import { AppStore } from '@core/state/app.store';
import { AppsStore } from '@core/state/apps.store';
import { ChatsStore } from '@core/state/chats.store';
import { UsersStore } from '@core/state/users.store';
import { SearchStore } from '@core/state/search.store';
import { IconComponent } from '@shared/atoms/icon/icon.component';
import { OutsideDirective } from '@shared/atoms/outside/outside.directive';

/** Molecule · share-link panel — the URL carries every active search */
@Component({
  selector: 'app-link-panel',
  standalone: true,
  imports: [IconComponent, OutsideDirective],
  changeDetection: ChangeDetectionStrategy.Default,
  templateUrl: './link-panel.component.html',
  styleUrl: './link-panel.component.scss',
})
export class LinkPanelComponent {
  public readonly $anchor = input.required<HTMLElement>({ alias: 'anchor' });
  public readonly closed = output<void>();
  private _store = inject(AppStore);
  private _searchStore = inject(SearchStore);
  private _appsStore = inject(AppsStore);
  private _usersStore = inject(UsersStore);
  private _chatsStore = inject(ChatsStore);
  public rect!: DOMRect;
  public left = 8;
  public url = location.href;
  public rows: string[][] = [];
  public ngOnInit(): void {
    this.rect = this.$anchor().getBoundingClientRect();
    this.left = Math.max(8, Math.min(this.rect.left, innerWidth - Math.min(380, innerWidth - 16) - 8));
    const appState = this._store.$state(),
      listSearch = this._searchStore.combinedSearchText(),
      chatSearch = this._searchStore.chatSearchText(),
      rows: string[][] = [];
    if (this._store.$complexSearchRun()) {
      rows.push([
        'filter',
        'חיפוש מורכב / כללי',
        appState.globalSearch || (appState.complexQuery && (appState.complexQuery as any).name) || 'שאילתה פעילה',
      ]);
    }
    if (appState.appId && appState.appId !== 'none') {
      rows.push([
        'globe',
        'אפליקציה',
        appState.appId === 'all' ? 'כל האפליקציות' : this._appsStore.appById(appState.appId)?.name,
      ]);
    }
    if (appState.usersSearch) {
      rows.push(['search', 'חיפוש משתמשים', appState.usersSearch]);
    }
    if (appState.subjectId) {
      rows.push(['user', 'משתמש', this._usersStore.userOrPerson(appState.subjectId)?.name]);
    }
    if (listSearch) {
      rows.push(['search', 'חיפוש צ׳אטים', listSearch]);
    }
    if (appState.activeChat) {
      rows.push(['msgmatch', 'צ׳אט', this._chatsStore.chatById(appState.activeChat)?.title ?? '']);
    }
    if (appState.chatSearchOpen && chatSearch) {
      rows.push(['search', 'חיפוש בצ׳אט', chatSearch]);
    }
    this.rows = rows;
  }
  public copy(): void {
    copyText(this.url);
    this._store.dispatch({ type: 'TOAST', text: 'הקישור הועתק · פתיחתו תשחזר את החיפוש', icon: 'link' });
    this.closed.emit();
  }
}
