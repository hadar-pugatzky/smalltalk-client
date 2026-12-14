import {
  AfterViewChecked,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  OnDestroy,
  computed,
  effect,
  inject,
  viewChild,
} from '@angular/core';
import { TZ } from '@core/data/corpus.db';
import { filtersActive } from '@core/domain/facets.util';
import { stCopy } from '@core/domain/query.engine';
import { CX_API } from '@core/api/cx.api';
import { CxStaged } from '@core/api/cx-staged.state';
import { AppStore } from '@core/state/app.store';
import { skW } from '@core/ui-state/skeleton-clock.util';
import { IconComponent } from '@shared/atoms/icon/icon.component';
import { AvatarComponent } from '@shared/atoms/avatar/avatar.component';
import { SkelComponent, SkelNoteComponent } from '@shared/atoms/skeleton/skeleton.component';
import { MultiHighlightComponent } from '@shared/atoms/highlight/multi-highlight.component';
import { SkelChatRowsComponent } from '@shared/molecules/skeletons/skeletons.component';
import { ChatReadTicksComponent } from '@shared/molecules/read-ticks/read-ticks.component';
import { CX_SORTS } from '@core/domain/facets.consts';

/** Organism · complex-search results as chat rows (3-stage: ids → rows → matches) */
@Component({
  selector: 'st-cx-result-list',
  standalone: true,
  imports: [
    IconComponent,
    AvatarComponent,
    SkelComponent,
    SkelNoteComponent,
    MultiHighlightComponent,
    SkelChatRowsComponent,
    ChatReadTicksComponent,
  ],
  changeDetection: ChangeDetectionStrategy.Default,
  styles: [':host{display:contents}'],
  template: ` <div class="pane-list">
    <div class="cxr-head">
      <div class="cxr-top">
        <svg
          st-icon
          name="filter"
          [size]="16"
        ></svg>
        תוצאות חיפוש מורכב
        @if (s().cx?.name) {
          <span
            class="cxr-name"
            [title]="s().cx.name"
            >· {{ s().cx.name }}</span
          >
        }
        <div class="cxr-acts">
          <button
            class="cxr-b"
            title="העתק קישור"
            (click)="copyLink()"
          >
            <svg
              st-icon
              name="link"
              [size]="13"
            ></svg>
            העתק קישור
          </button>
          <button
            class="cxr-b"
            title="ערוך שאילתה"
            (click)="store.dispatch({ type: 'OPEN_CX' })"
          >
            <svg
              st-icon
              name="edit"
              [size]="13"
            ></svg>
            ערוך שאילתה
          </button>
          <button
            class="cxr-b"
            title="נקה"
            (click)="store.dispatch({ type: 'CLEAR_CX' })"
          >
            <svg
              st-icon
              name="close"
              [size]="13"
            ></svg>
            נקה
          </button>
        </div>
      </div>
      <div class="cxr-sum">
        @if (loading()) {
          <span class="cxs-run"
            ><span class="sk-spin"></span>{{ nAct() > 0 ? 'מסנן תוצאות…' : 'מחפש…'
            }}<button
              class="cxs-cancel"
              (click)="S.cancel()"
            >
              <svg
                st-icon
                name="close"
                [size]="12"
              ></svg>
              בטל חיפוש
            </button></span
          >
        } @else if (v().total != null) {
          <span
            ><b>{{ v().total }}</b> {{ v().total === 1 ? 'הודעה תואמת' : 'הודעות תואמות' }}
            @if (v().chats === 1) {
              בצ׳אט אחד
            } @else {
              ב־<b>{{ v().chats }}</b> צ׳אטים
            }
          </span>
          @if (nAct() > 0) {
            <span class="cxr-of">מתוך {{ v().before }} לפני סינון</span>
          }
        }
      </div>
      <div class="cxr-sort">
        <svg
          st-icon
          name="sort"
          [size]="13"
        ></svg
        ><span class="fr-cl">מיון</span>
        <div class="fr-seg">
          @for (x of sorts; track x.id) {
            <button
              [class.on]="(s().cxSort || 'hits') === x.id"
              (click)="store.dispatch({ type: 'SET_CXSORT', sort: x.id })"
            >
              {{ x.label }}
            </button>
          }
        </div>
      </div>
    </div>
    <div class="list-scroll scroll">
      @if (loading()) {
        <st-skel-chat-rows
          [n]="8"
          badge
        />
      }
      @if (v().phase === 'cancelled') {
        <div class="empty-list cxs-msg">
          החיפוש בוטל.<button
            class="cxr-b"
            (click)="S.start()"
          >
            <svg
              st-icon
              name="reset"
              [size]="13"
            ></svg>
            הרץ שוב
          </button>
        </div>
      }
      @if (v().phase === 'error') {
        <div class="empty-list cxs-msg">
          החיפוש נכשל.<button
            class="cxr-b"
            (click)="S.start()"
          >
            <svg
              st-icon
              name="reset"
              [size]="13"
            ></svg>
            נסה שוב
          </button>
        </div>
      }
      @if (v().phase === 'ready' && !v().items.length) {
        <div class="empty-list">
          {{
            nAct() > 0
              ? 'אין תוצאות לסינון הזה — הסר או שנה סינון.'
              : 'אין הודעות תואמות — ערוך את השאילתה בחלון החיפוש.'
          }}
        </div>
      }
      @if (v().phase === 'ready') {
        @for (it of v().items; track it.chatId) {
          @let row = v().rows[it.chatId];
          @if (!row) {
            <div class="chat-row cxrow sk-row cxs-s2">
              <span
                st-skel
                [w]="49"
                [h]="49"
                circle
              ></span>
              <div class="sk-lines">
                <div class="sk-l">
                  <span
                    st-skel
                    [w]="skW(it.n, ['52%', '40%', '62%'])"
                    [h]="13"
                  ></span
                  ><span class="g"></span
                  ><span
                    st-skel
                    [w]="34"
                    [h]="10"
                  ></span>
                </div>
                <div class="sk-l">
                  <span
                    st-skel
                    [w]="16"
                    [h]="16"
                    [r]="4"
                  ></span
                  ><span
                    st-skel
                    [w]="skW(it.n, ['70%', '58%', '80%'])"
                    [h]="11"
                  ></span
                  ><span class="g"></span><span class="badge">{{ it.n }}</span>
                </div>
              </div>
            </div>
          } @else if (row.err) {
            <div class="chat-row cxrow cxs-err">
              <span class="cxs-err-i"
                ><svg
                  st-icon
                  name="info"
                  [size]="20"
                ></svg
              ></span>
              <div class="meta">
                <div class="line1"><span class="title">לא ניתן לטעון את התוצאה</span></div>
                <div class="line2">
                  <button
                    class="cxr-b"
                    (click)="S.retryRow(it.chatId)"
                  >
                    <svg
                      st-icon
                      name="reset"
                      [size]="13"
                    ></svg>
                    נסה שוב</button
                  ><span
                    class="g"
                    style="flex:1"
                  ></span
                  ><span class="badge">{{ it.n }}</span>
                </div>
              </div>
            </div>
          } @else {
            @let c = row.chat!;
            <div
              class="chat-row cxrow"
              [class.active]="s().activeChat === c.id"
              (click)="store.dispatch({ type: 'OPEN_CX_CHAT', chatId: c.id, msgId: row.msgId })"
            >
              <div
                st-avatar
                [name]="c.title"
                [letter]="c.letter"
                [color]="c.color"
                [size]="49"
              ></div>
              <div class="meta">
                <div class="line1">
                  <span class="title">{{ c.title }}</span><st-chat-read-ticks [chat]="c" /><span class="time">{{
                    TZ(row.t)
                  }}</span>
                </div>
                <div class="line2">
                  <span
                    class="src"
                    [style.background]="c.app.color"
                    [title]="c.app.name"
                    >{{ c.app.letter }}</span
                  >
                  @if (row.src === 'vt' || row.src === 'vtTr') {
                    <span
                      class="cx-trmark"
                      title="ההתאמה נמצאה בתמלול הקלטה"
                      ><svg
                        st-icon
                        name="mic"
                        [size]="13"
                      ></svg
                    ></span>
                  }
                  @if (row.src === 'tr' || row.src === 'vtTr') {
                    <span
                      class="cx-trmark"
                      title="ההתאמה נמצאה בתרגום"
                      ><svg
                        st-icon
                        name="translate"
                        [size]="13"
                      ></svg
                    ></span>
                  }
                  @if (row.src === 'fc') {
                    <span
                      class="cx-trmark"
                      title="ההתאמה נמצאה בתוכן קובץ"
                      ><svg
                        st-icon
                        name="file"
                        [size]="13"
                      ></svg
                    ></span>
                  }
                  <span class="preview cx-snip"
                    ><st-mhl
                      [text]="row.snippet"
                      [terms]="terms()"
                  /></span>
                  @if (row.attach && row.src !== 'fc') {
                    <span class="cx-clip"
                      ><svg
                        st-icon
                        name="file"
                        [size]="13"
                      ></svg
                    ></span>
                  }
                  <span class="badge">{{ it.n }}</span>
                </div>
              </div>
            </div>
          }
        }
        @if (v().next != null) {
          <div
            #sent
            class="inf-sent"
          >
            @if (v().more) {
              <st-skel-chat-rows
                [n]="2"
                badge
              /><st-skel-note text="טוען עוד…" />
            }
          </div>
        }
      }
      <div style="height:12px"></div>
    </div>
  </div>`,
})
export class CxResultListComponent implements AfterViewChecked, OnDestroy {
  readonly store = inject(AppStore);
  readonly S = new CxStaged(inject(CX_API));
  private sent = viewChild<ElementRef<HTMLElement>>('sent');
  private io: IntersectionObserver | null = null;
  private observed: HTMLElement | null = null;
  readonly sorts = CX_SORTS;
  readonly TZ = TZ;
  readonly skW = skW;
  readonly s = computed<any>(() => this.store.st());
  readonly v = this.S.s;
  readonly terms = computed(() => this.s().cxRan?.terms || []);
  readonly nAct = computed(() => filtersActive(this.s().cxFilters));
  readonly loading = computed(() => this.v().phase === 's1');
  constructor() {
    effect(() => {
      const s = this.s();
      this.S.bind(s.cxRan, s.cxFilters, s.cxModes, s.cxSort);
    });
  }
  ngAfterViewChecked(): void {
    const el = this.sent()?.nativeElement || null,
      can = this.v().phase === 'ready' && !this.v().more && this.v().next != null;
    if (el === this.observed && !!this.io === can) return;
    this.io?.disconnect();
    this.io = null;
    this.observed = el;
    if (!el || !can) return;
    this.io = new IntersectionObserver(
      (es) => {
        if (es[0].isIntersecting) this.S.loadMore();
      },
      { root: el.closest('.scroll'), rootMargin: '0px 0px 160px 0px' },
    );
    this.io.observe(el);
  }
  copyLink(): void {
    stCopy(location.href);
    this.store.dispatch({ type: 'TOAST', text: 'הקישור לתוצאות הועתק · כולל השאילתה והסינונים', icon: 'link' });
  }
  ngOnDestroy(): void {
    this.io?.disconnect();
    this.S.destroy();
  }
}
