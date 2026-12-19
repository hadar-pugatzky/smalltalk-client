import { ChangeDetectionStrategy, Component, HostListener, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  countConditions,
  defaultQuery,
  copyText,
  treeAdd,
  treeRemove,
  treeUpdate,
  writeQueryHash,
} from '@core/domain/query.engine';
import { AppStore } from '@core/state/app.store';
import { AppsStore } from '@core/state/apps.store';
import { SavedSearchesStore } from '@core/state/saved-searches.store';
import { ScopeChatsStore } from '@core/state/scope-chats.store';
import { SearchStore } from '@core/state/search.store';
import { IconComponent } from '@shared/atoms/icon/icon.component';
import { OutsideDirective } from '@shared/atoms/outside/outside.directive';
import { SkeletonComponent } from '@shared/atoms/skeleton/skeleton.component';
import { Infinite, InfiniteSentinelComponent } from '@shared/molecules/infinite/infinite-scroll.component';
import { BracketGroupComponent } from '@features/complex-search/organisms/query-builder/bracket-group.component';
import { QueryGroup, Query } from '@core/types/query.types';
import { SavedSearch } from '@core/types/saved-searches.types';
import { toAppIds } from '@core/domain/search.util';
import { TreeOperator } from '@features/complex-search/types/query-builder.types';

function complexSearchWindowAnchor() {
  const inlineSearch = document.querySelector('.global-search-inline');
  const parent = inlineSearch && inlineSearch.parentElement;
  if (!parent) {
    return { x: 24, y: 70, width: 640 };
  }
  const rect = parent.getBoundingClientRect();
  const width = Math.max(rect.width, Math.min(560, window.innerWidth - 16));
  return { x: Math.max(8, Math.min(rect.right - width, window.innerWidth - width - 8)), y: rect.bottom + 6, width };
}

/** Organism · the floating complex-search window (bracket tree builder + saved searches) */
@Component({
  selector: 'app-complex-search',
  standalone: true,
  imports: [
    IconComponent,
    FormsModule,
    SkeletonComponent,
    InfiniteSentinelComponent,
    BracketGroupComponent,
    OutsideDirective,
  ],
  changeDetection: ChangeDetectionStrategy.Default,
  styleUrl: './complex-search.component.scss',
  templateUrl: './complex-search.component.html',
})
export class ComplexSearchComponent {
  private _searchStore = inject(SearchStore);
  public readonly store = inject(AppStore);
  public readonly savedSearchesStore = inject(SavedSearchesStore);
  public readonly appsStore = inject(AppsStore);
  /** the top-bar star/branch buttons toggle the window themselves, so they don't count as "outside" */
  public readonly toggles = document.querySelector('.global-search-inline');
  private _source: Query = this.store.$state().complexQuery || defaultQuery(this.store.$state().appId);
  public readonly $tree = signal<QueryGroup>(this._source.tree);
  public readonly $box = signal(complexSearchWindowAnchor());
  public readonly $savePanel = signal<'save' | 'list' | null>(null);
  public readonly $name = signal(this._source.name || '');
  public readonly $appId = computed(() => this.store.$state().appId);
  public readonly $editing = computed<SavedSearch | null>(() => {
    const appState = this.store.$state();
    return this.savedSearchesStore.entityMap()[appState.complexSearchEditId ?? ''] || null;
  });
  public readonly $scopeChats = inject(ScopeChatsStore).chats;
  public readonly $hits = computed(() => {
    const slice = this._searchStore.searchMapper().complexSearch;
    return slice.query ? slice.total : null;
  });
  public readonly $conditionCount = computed(() => countConditions(this.$tree()));
  public readonly savedInfinite = new Infinite<any>(
    () => this.savedSearchesStore.mine(),
    () => this.$savePanel(),
    10,
    8,
  );

  private _query(): Query {
    return { appId: this.$appId(), contacts: [], rooms: [], tree: this.$tree(), name: this._source.name || '' };
  }
  public apply(treeOperator: TreeOperator): void {
    this.$tree.update(
      (group) =>
        (treeOperator.kind === 'update'
          ? treeUpdate(group, treeOperator.id, treeOperator.patch)
          : treeOperator.kind === 'remove'
            ? treeRemove(group, treeOperator.id)
            : treeAdd(group, treeOperator.groupId, treeOperator.child)) as QueryGroup,
    );
  }
  public close(): void {
    this.store.dispatch({ type: 'CLOSE_COMPLEX_SEARCH' });
  }
  public run(): void {
    this.store.dispatch({ type: 'RUN_COMPLEX_SEARCH', complexQuery: this._query() });
    this.close();
  }
  public saveNew(): void {
    const name = this.$name().trim();
    if (!name) {
      return;
    }
    this.store.dispatch({
      type: 'SAVE_SEARCH',
      search: { name: name, appId: this.$appId(), tree: this.$tree() },
    });
    this.$savePanel.set(null);
  }
  public update(): void {
    const editing = this.$editing();
    if (!editing) {
      return;
    }
    this.store.dispatch({
      type: 'UPDATE_SEARCH',
      id: editing.id,
      patch: { name: this.$name().trim() || editing.name, appId: this._savedAppId(editing), tree: this.$tree() },
    });
    this.$savePanel.set(null);
  }
  /** The picked application, or the saved one while the picker holds none or several. */
  private _savedAppId(editing: SavedSearch): string {
    const appIds = toAppIds(this.$appId());
    return appIds?.length === 1 ? appIds[0] : editing.appId;
  }
  public load(search: any): void {
    this.$savePanel.set(null);
    this.store.dispatch({ type: 'LOAD_SEARCH', search: search });
    this.close();
  }
  public editSearch(search: any): void {
    const editing = this.$editing();
    this.$savePanel.set(null);
    this.store.dispatch({
      type: editing && editing.id === search.id ? 'DETACH_SEARCH' : 'EDIT_SEARCH',
      search: search,
    });
  }
  public reset(): void {
    this.$name.set('');
    this.$savePanel.set(null);
    this.$tree.set(defaultQuery(this.$appId()).tree);
    this.store.dispatch({ type: 'NEW_COMPLEX_SEARCH' });
  }
  public copyLink(): void {
    writeQueryHash(this._query());
    copyText(location.href);
    this.store.dispatch({ type: 'TOAST', text: 'הקישור לחיפוש הועתק', icon: 'link' });
  }
  @HostListener('window:keydown', ['$event']) public onKey(event: KeyboardEvent): void {
    if (event.key === 'Escape') {
      this.close();
    }
  }
  @HostListener('window:resize') public onResize(): void {
    this.$box.set(complexSearchWindowAnchor());
  }
}
