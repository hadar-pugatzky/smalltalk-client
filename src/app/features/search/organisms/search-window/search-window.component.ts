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
import { SkelComponent } from '@shared/atoms/skeleton/skeleton.component';
import { Infinite, InfSentinelComponent } from '@shared/molecules/infinite/infinite-scroll.component';
import { BracketGroupComponent } from '@features/search/organisms/query-builder/bracket-builder.components';
import { QGroup, Query } from '@core/domain/query.types';
import { TreeOp } from '@features/search/organisms/query-builder/query-builder.types';

function cxwAnchor() {
  const g = document.querySelector('.gs-inline');
  const el = g && g.parentElement;
  if (!el) return { x: 24, y: 70, w: 640 };
  const r = el.getBoundingClientRect();
  const w = Math.max(r.width, Math.min(560, window.innerWidth - 16));
  return { x: Math.max(8, Math.min(r.right - w, window.innerWidth - w - 8)), y: r.bottom + 6, w };
}

/** Organism · the floating complex-search window (bracket tree builder + saved searches) */
@Component({
  selector: 'st-search-window',
  standalone: true,
  imports: [IconComponent, FormsModule, SkelComponent, InfSentinelComponent, BracketGroupComponent],
  changeDetection: ChangeDetectionStrategy.Default,
  styles: [':host{display:contents}'],
  template: ` @let ed = editing();
    <div
      class="cxw2 dd"
      [style.left.px]="box().x"
      [style.top.px]="box().y"
      [style.width.px]="box().w"
      [style.max-height]="'calc(100vh - ' + (box().y + 12) + 'px)'"
    >
      <div class="cxw2-head">
        <div class="cxw-t">
          <svg
            st-icon
            name="filter"
            [size]="16"
          ></svg>
          {{ ed ? 'עריכת חיפוש שמור' : 'חיפוש מורכב' }}
        </div>
        @if (ed) {
          <span class="cxw-edit"
            ><svg
              st-icon
              name="star"
              [size]="12"
            ></svg>
            {{ ed.name }}
            <button
              class="cxw-edit-x"
              title="בטל בחירה — הפסק לערוך את החיפוש השמור"
              (pointerdown)="$event.stopPropagation()"
              (click)="name.set(''); store.dispatch({ type: 'DETACH_SEARCH' })"
            >
              <svg
                st-icon
                name="close"
                [size]="11"
              ></svg></button
          ></span>
        }
        @if (hits() !== null) {
          <span class="cxw-hits">{{ hits() }} תוצאות</span>
        }
        <div style="flex:1"></div>
        <button
          class="cxw-b"
          title="העתק קישור לחיפוש"
          (click)="copyLink()"
        >
          <svg
            st-icon
            name="link"
            [size]="16"
          ></svg>
        </button>
        <button
          class="cxw-b"
          title="סגור (Esc)"
          (click)="close()"
        >
          <svg
            st-icon
            name="close"
            [size]="16"
          ></svg>
        </button>
      </div>

      <div class="cxw2-flow scroll">
        <div class="cxw2-tree">
          <st-bracket-group
            [node]="tree()"
            [depth]="0"
            [scopeChats]="scopeChats()"
            (op)="apply($event)"
          />
        </div>
      </div>

      @if (savePanel(); as sp) {
        <div class="cxs">
          <div class="cxs-head">
            <svg
              st-icon
              [name]="sp === 'list' ? 'star' : 'save'"
              [size]="15"
            ></svg>
            {{ sp === 'list' ? 'טען חיפוש שמור' : ed ? 'עדכון או שמירה כחדש' : 'שמירת החיפוש' }}
            <div style="flex:1"></div>
            <button
              class="cxw-b"
              (click)="savePanel.set(null)"
              title="סגור"
            >
              <svg
                st-icon
                name="close"
                [size]="15"
              ></svg>
            </button>
          </div>
          @if (sp === 'save') {
            <form
              class="cxs-new"
              (submit)="$event.preventDefault(); saveNew()"
            >
              <input
                #ni
                [ngModel]="name()"
                (ngModelChange)="name.set($event)"
                name="nm"
                placeholder="שם לחיפוש הנוכחי…"
                autofocus
              />
              @if (ed) {
                <button
                  class="btn-run sm"
                  type="button"
                  (click)="update()"
                >
                  <svg
                    st-icon
                    name="save"
                    [size]="14"
                  ></svg>
                  עדכן
                </button>
              }
              <button
                [class]="(ed ? 'btn-ghost' : 'btn-run') + ' sm'"
                type="submit"
                [disabled]="!name().trim()"
              >
                {{ ed ? 'שמור כחדש' : 'שמור' }}
              </button>
            </form>
          } @else {
            <div class="cxs-list scroll">
              @if (!store.st().savedSearches.length) {
                <div class="cxs-empty">אין עדיין חיפושים שמורים</div>
              }
              @for (s of savedInf.shown(); track s.id) {
                <div
                  class="cxs-row"
                  [class.on]="ed && ed.id === s.id"
                  (click)="load(s)"
                  title="הרץ את החיפוש"
                >
                  <svg
                    st-icon
                    [name]="s.pinned ? 'star' : 'filter'"
                    [size]="14"
                  ></svg>
                  <span class="cxs-nm">{{ s.name }}</span><span class="cxs-meta">{{ s.hits }} תוצאות</span>
                  <button
                    class="cxw-b"
                    title="טען לעריכה בבונה"
                    (click)="$event.stopPropagation(); editS(s)"
                  >
                    <svg
                      st-icon
                      [name]="ed && ed.id === s.id ? 'close' : 'edit'"
                      [size]="14"
                    ></svg>
                  </button>
                </div>
              }
              <st-inf-sentinel [inf]="savedInf">
                @for (i of [0, 1, 2]; track i) {
                  <div class="cxs-row cxs-sk">
                    <span
                      st-skel
                      [w]="14"
                      [h]="14"
                      [r]="4"
                    ></span
                    ><span
                      st-skel
                      [w]="[150, 190, 120][i]"
                      [h]="12"
                    ></span
                    ><span style="flex:1"></span
                    ><span
                      st-skel
                      [w]="46"
                      [h]="10"
                    ></span
                    ><span
                      st-skel
                      [w]="22"
                      [h]="22"
                      [r]="6"
                    ></span>
                  </div>
                }
              </st-inf-sentinel>
            </div>
          }
        </div>
      }

      <div class="cxw-foot">
        <button
          class="btn-run"
          (click)="run()"
        >
          <svg
            st-icon
            name="search"
            [size]="16"
          ></svg>
          הרץ חיפוש
        </button>
        <button
          class="btn-ghost"
          [class.on]="savePanel() === 'save'"
          (click)="savePanel.set(savePanel() === 'save' ? null : 'save')"
          [title]="ed ? 'עדכן את החיפוש השמור' : 'שמור את החיפוש הנוכחי'"
        >
          <svg
            st-icon
            name="save"
            [size]="15"
          ></svg
          ><span class="cxw-sl">{{ ed ? 'עדכן' : 'שמור' }}</span>
        </button>
        <button
          class="btn-ghost"
          (click)="reset()"
          title="חיפוש חדש — נקה תנאים, תוצאות ובחירת חיפוש שמור"
        >
          <svg
            st-icon
            name="reset"
            [size]="15"
          ></svg
          ><span class="cxw-sl">חדש</span>
        </button>
      </div>
    </div>`,
})
export class SearchWindowComponent {
  readonly store = inject(AppStore);
  private src: Query = this.store.st().cx || defaultQuery(this.store.st().appId);
  readonly tree = signal<QGroup>(this.src.tree);
  readonly box = signal(cxwAnchor());
  readonly savePanel = signal<'save' | 'list' | null>(null);
  readonly name = signal(this.src.name || '');
  readonly appId = computed(() => this.store.st().appId);
  readonly editing = computed<any>(() => {
    const s = this.store.st();
    return s.savedSearches.find((x: any) => x.id === s.cxEditId) || null;
  });
  readonly scopeChats = computed(() => D.chats.filter((c) => appHas(this.appId(), c.appId)));
  readonly hits = computed(() => {
    const r = this.store.st().cxRan;
    return r ? r.results.length : null;
  });
  readonly nConds = computed(() => countConds(this.tree()));
  readonly savedInf = new Infinite<any>(
    () => this.store.st().savedSearches,
    () => this.savePanel(),
    10,
    8,
  );

  private query(): Query {
    return { appId: this.appId(), contacts: [], rooms: [], tree: this.tree(), name: this.src.name || '' };
  }
  apply(o: TreeOp): void {
    this.tree.update(
      (t) =>
        (o.k === 'upd'
          ? treeUpdate(t, o.id, o.patch)
          : o.k === 'rm'
            ? treeRemove(t, o.id)
            : treeAdd(t, o.groupId, o.child)) as QGroup,
    );
  }
  close(): void {
    this.store.dispatch({ type: 'CLOSE_CX' });
  }
  run(): void {
    this.store.dispatch({ type: 'RUN_CX', cx: this.query() });
    this.close();
  }
  saveNew(): void {
    const n = this.name().trim();
    if (!n) return;
    this.store.dispatch({
      type: 'SAVE_SEARCH',
      search: { name: n, appId: this.appId(), tree: this.tree(), note: '', hits: this.hits() || 0 },
    });
    this.savePanel.set(null);
  }
  update(): void {
    const ed = this.editing();
    if (!ed) return;
    this.store.dispatch({
      type: 'UPDATE_SEARCH',
      id: ed.id,
      patch: { name: this.name().trim() || ed.name, appId: this.appId(), tree: this.tree(), lastRun: 'עכשיו' },
    });
    this.savePanel.set(null);
  }
  load(s: any): void {
    this.savePanel.set(null);
    this.store.dispatch({ type: 'LOAD_SEARCH', search: s });
    this.close();
  }
  editS(s: any): void {
    const ed = this.editing();
    this.savePanel.set(null);
    this.store.dispatch({ type: ed && ed.id === s.id ? 'DETACH_SEARCH' : 'EDIT_SEARCH', search: s });
  }
  reset(): void {
    this.name.set('');
    this.savePanel.set(null);
    this.tree.set(defaultQuery(this.appId()).tree);
    this.store.dispatch({ type: 'NEW_CX' });
  }
  copyLink(): void {
    writeQueryHash(this.query());
    stCopy(location.href);
    this.store.dispatch({ type: 'TOAST', text: 'הקישור לחיפוש הועתק', icon: 'link' });
  }
  @HostListener('window:keydown', ['$event']) onKey(e: KeyboardEvent): void {
    if (e.key === 'Escape') this.close();
  }
  @HostListener('window:resize') onResize(): void {
    this.box.set(cxwAnchor());
  }
}
