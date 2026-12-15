import { ChangeDetectionStrategy, Component, HostListener, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { D, appHas } from '@core/data/corpus.db';
import {
  countConds,
  defaultQuery,
  stCopy,
  treeAdd,
  treeRemove,
  treeUpdate,
  writeQueryHash,
} from '@core/domain/query.engine';
import { AppStore } from '@core/state/app.store';
import { IconComponent } from '@shared/atoms/icon/icon.component';
import { OutsideDirective } from '@shared/atoms/outside/outside.directive';
import { SkelComponent } from '@shared/atoms/skeleton/skeleton.component';
import { Infinite, InfSentinelComponent } from '@shared/molecules/infinite/infinite-scroll.component';
import { BracketGroupComponent } from '@features/complex-search/organisms/query-builder/bracket-group.component';
import { QGroup, Query } from '@core/types/query.types';
import { TreeOp } from '@features/complex-search/types/query-builder.types';

function cxwAnchor() {
  const g = document.querySelector('.gs-inline');
  const el = g && g.parentElement;
  if (!el) {
    return { x: 24, y: 70, w: 640 };
  }
  const r = el.getBoundingClientRect();
  const w = Math.max(r.width, Math.min(560, window.innerWidth - 16));
  return { x: Math.max(8, Math.min(r.right - w, window.innerWidth - w - 8)), y: r.bottom + 6, w };
}

/** Organism · the floating complex-search window (bracket tree builder + saved searches) */
@Component({
  selector: 'app-complex-search',
  standalone: true,
  imports: [IconComponent, FormsModule, SkelComponent, InfSentinelComponent, BracketGroupComponent, OutsideDirective],
  changeDetection: ChangeDetectionStrategy.Default,
  styleUrl: './complex-search.component.scss',
  templateUrl: './complex-search.component.html',
})
export class ComplexSearchComponent {
  public readonly store = inject(AppStore);
  /** the top-bar star/branch buttons toggle the window themselves, so they don't count as "outside" */
  public readonly toggles = document.querySelector('.gs-inline');
  private _src: Query = this.store.$st().cx || defaultQuery(this.store.$st().appId);
  public readonly $tree = signal<QGroup>(this._src.tree);
  public readonly $box = signal(cxwAnchor());
  public readonly $savePanel = signal<'save' | 'list' | null>(null);
  public readonly $name = signal(this._src.name || '');
  public readonly $appId = computed(() => this.store.$st().appId);
  public readonly $editing = computed<any>(() => {
    const s = this.store.$st();
    return s.savedSearches.find((x: any) => x.id === s.cxEditId) || null;
  });
  public readonly $scopeChats = computed(() => D.chats.filter((c) => appHas(this.$appId(), c.appId)));
  public readonly $hits = computed(() => {
    const r = this.store.$st().cxRan;
    return r ? r.results.length : null;
  });
  public readonly $nConds = computed(() => countConds(this.$tree()));
  public readonly savedInf = new Infinite<any>(
    () => this.store.$st().savedSearches,
    () => this.$savePanel(),
    10,
    8,
  );

  private _query(): Query {
    return { appId: this.$appId(), contacts: [], rooms: [], tree: this.$tree(), name: this._src.name || '' };
  }
  public apply(o: TreeOp): void {
    this.$tree.update(
      (t) =>
        (o.k === 'upd'
          ? treeUpdate(t, o.id, o.patch)
          : o.k === 'rm'
            ? treeRemove(t, o.id)
            : treeAdd(t, o.groupId, o.child)) as QGroup,
    );
  }
  public close(): void {
    this.store.dispatch({ type: 'CLOSE_CX' });
  }
  public run(): void {
    this.store.dispatch({ type: 'RUN_CX', cx: this._query() });
    this.close();
  }
  public saveNew(): void {
    const n = this.$name().trim();
    if (!n) {
      return;
    }
    this.store.dispatch({
      type: 'SAVE_SEARCH',
      search: { name: n, appId: this.$appId(), tree: this.$tree(), note: '', hits: this.$hits() || 0 },
    });
    this.$savePanel.set(null);
  }
  public update(): void {
    const ed = this.$editing();
    if (!ed) {
      return;
    }
    this.store.dispatch({
      type: 'UPDATE_SEARCH',
      id: ed.id,
      patch: { name: this.$name().trim() || ed.name, appId: this.$appId(), tree: this.$tree(), lastRun: 'עכשיו' },
    });
    this.$savePanel.set(null);
  }
  public load(s: any): void {
    this.$savePanel.set(null);
    this.store.dispatch({ type: 'LOAD_SEARCH', search: s });
    this.close();
  }
  public editS(s: any): void {
    const ed = this.$editing();
    this.$savePanel.set(null);
    this.store.dispatch({ type: ed && ed.id === s.id ? 'DETACH_SEARCH' : 'EDIT_SEARCH', search: s });
  }
  public reset(): void {
    this.$name.set('');
    this.$savePanel.set(null);
    this.$tree.set(defaultQuery(this.$appId()).tree);
    this.store.dispatch({ type: 'NEW_CX' });
  }
  public copyLink(): void {
    writeQueryHash(this._query());
    stCopy(location.href);
    this.store.dispatch({ type: 'TOAST', text: 'הקישור לחיפוש הועתק', icon: 'link' });
  }
  @HostListener('window:keydown', ['$event']) public onKey(e: KeyboardEvent): void {
    if (e.key === 'Escape') {
      this.close();
    }
  }
  @HostListener('window:resize') public onResize(): void {
    this.$box.set(cxwAnchor());
  }
}
