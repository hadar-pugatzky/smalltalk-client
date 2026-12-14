import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { NgTemplateOutlet } from '@angular/common';
import { D, TZ, tzLabel } from '@core/data/corpus.db';
import { Nick } from '@core/domain/nickname.util';
import { exprTokens } from '@core/domain/query.engine';
import { STQ } from '@core/domain/queues.model';
import { TEAM_SEARCHES, analyst } from '@core/domain/saved-searches.model';
import { ssSpan } from '@core/domain/smart-summary.util';
import { skW, skelOwner } from '@core/ui-state/skeleton-clock.util';
import { AppStore } from '@core/state/app.store';
import { IconComponent } from '@shared/atoms/icon/icon.component';
import { AppStackComponent } from '@shared/atoms/app-stack/app-stack.component';
import { SkelComponent, SkelNoteComponent } from '@shared/atoms/skeleton/skeleton.component';
import { AppPickerComponent } from '@shared/molecules/app-picker/app-picker.component';
import { Infinite } from '@shared/molecules/infinite/infinite-scroll.component';
import { SS_OPTS } from '@core/consts/smart-summary.consts';
import { KEYS } from '@core/consts/profile.consts';

/** Atom · on/off switch */
@Component({
  selector: 'st-switch',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.Default,
  styles: [':host{display:contents}'],
  template: `<button
    class="sw"
    [class.on]="on()"
    (click)="change.emit(!on())"
    [attr.aria-pressed]="on()"
  >
    <span class="knob"></span>
    @if (label()) {
      <em>{{ label() }}</em>
    }
  </button>`,
})
export class SwitchComponent {
  readonly on = input(false);
  readonly label = input('');
  readonly change = output<boolean>();
}

/** Atom · query expression chips */
@Component({
  selector: 'st-search-chips',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.Default,
  styles: [':host{display:contents}'],
  template: `<div class="sv-expr">
    @for (t of toks(); track $index) {
      <span [class]="t.cls">{{ t.t }}</span>
    }
  </div>`,
})
export class SearchChipsComponent {
  readonly s = input.required<any>();
  readonly toks = computed(() => exprTokens(this.s().tree));
}

/** Molecule · default-app selector */
@Component({
  selector: 'st-default-app-sel',
  standalone: true,
  imports: [IconComponent, AppStackComponent, AppPickerComponent],
  changeDetection: ChangeDetectionStrategy.Default,
  styles: [':host{display:contents}'],
  template: ` @let cur = D.appById[value()];
    <button
      #btn
      type="button"
      class="pfa-sel pfa-appbtn"
      [class.on]="open()"
      (click)="open.set(!open())"
    >
      <st-app-stack
        [id]="value()"
        [size]="22"
      /><span class="nm">{{ cur?.name }}</span>
      <span class="ct">{{
        cur?.id === 'all' ? 'כל המקורות' : $any(cur)?.multi ? $any(cur).ids.length + ' מקורות' : cur?.chats + ' צ׳אטים'
      }}</span>
      <svg
        st-icon
        name="chevdown"
        [size]="16"
        style="color:var(--c-text-2)"
      ></svg>
    </button>
    @if (open()) {
      <st-app-picker
        [anchor]="btn"
        [current]="value()"
        (pick)="pick.emit($event)"
        (closed)="open.set(false)"
      />
    }`,
})
export class DefaultAppSelComponent {
  readonly D = D;
  readonly value = input.required<string>();
  readonly pick = output<string>();
  readonly open = signal(false);
}

/** Molecule · one saved-search card */
@Component({
  selector: 'st-search-card',
  standalone: true,
  imports: [IconComponent, FormsModule, AppStackComponent, SwitchComponent, SearchChipsComponent],
  changeDetection: ChangeDetectionStrategy.Default,
  styles: [':host{display:contents}'],
  template: ` @let s = sv();
    @let app = D.appById[s.appId];
    <article class="sr">
      <div class="sr-main">
        <button
          class="sv-star"
          [title]="pinned() ? 'הסר מהמועדפים' : 'הוסף למועדפים'"
          (click)="pin.emit()"
        >
          <svg
            st-icon
            name="star"
            [size]="16"
            [style.color]="pinned() ? '#e9a53a' : 'var(--c-text-3)'"
          ></svg>
        </button>
        <div class="sr-body">
          <div class="sr-l1">
            @if (rename()) {
              <form
                class="sv-rename"
                (submit)="$event.preventDefault(); doRename()"
              >
                <input
                  #ri
                  [ngModel]="nameDraft()"
                  (ngModelChange)="nameDraft.set($event)"
                  name="nm"
                  (blur)="rename.set(false)"
                  (keydown.escape)="rename.set(false)"
                  (focus)="$any($event.target).select()"
                />
                <button
                  class="btn-run sm"
                  type="submit"
                  (mousedown)="$event.preventDefault()"
                >
                  שמור
                </button>
              </form>
            } @else if (mine()) {
              <button
                class="sc-name editable"
                title="לחץ לשינוי שם"
                (click)="startRename()"
              >
                <span>{{ s.name }}</span><svg
                  st-icon
                  name="edit"
                  [size]="13"
                ></svg>
              </button>
            } @else {
              <span class="sc-name">{{ s.name }}</span>
            }
            <span
              [title]="app?.name"
              style="display:inline-flex"
              ><st-app-stack
                [id]="s.appId"
                [size]="16"
            /></span>
            @if ($any(app)?.multi) {
              <span class="sc-apps">{{ app?.name }}</span>
            }
            <span class="sc-meta">
              @if (owner(); as o) {
                <span class="sc-own">{{ o.name }}</span><span class="sc-dot"></span>
              }
              <span>{{ s.hits }} תוצאות</span><span class="sc-dot"></span><span>הורץ {{ s.lastRun }}</span>
            </span>
          </div>
          <st-search-chips [s]="s" />
        </div>
        <div class="sr-acts">
          <button
            class="btn-run sm"
            (click)="store.dispatch({ type: 'LOAD_SEARCH', search: s })"
          >
            <svg
              st-icon
              name="search"
              [size]="14"
            ></svg>
            הרץ
          </button>
          <button
            class="arow-b"
            title="ערוך"
            (click)="store.dispatch({ type: 'EDIT_SEARCH', search: s })"
          >
            <svg
              st-icon
              name="edit"
              [size]="15"
            ></svg>
          </button>
          @if (mine()) {
            <button
              class="arow-b"
              title="שכפל"
              (click)="store.dispatch({ type: 'DUP_SEARCH', id: s.id })"
            >
              <svg
                st-icon
                name="copy"
                [size]="15"
              ></svg>
            </button>
            <button
              class="arow-b danger"
              title="מחק חיפוש"
              (click)="store.dispatch({ type: 'DELETE_SEARCH', id: s.id })"
            >
              <svg
                st-icon
                name="trash"
                [size]="15"
              ></svg>
            </button>
          } @else {
            <button
              class="arow-b"
              title="שמור עותק אצלי"
              (click)="copyMine()"
            >
              <svg
                st-icon
                name="copy"
                [size]="15"
              ></svg>
            </button>
          }
        </div>
      </div>
      <div class="sr-q">
        @if (queue(); as q) {
          @if (q.active) {
            <st-switch
              [on]="true"
              (change)="toggleQ()"
            /><svg
              st-icon
              name="queue"
              [size]="14"
            ></svg
            ><span class="srq-t">תור פעיל</span><span>{{ nPend() }} ממתינים</span>
            <div style="flex:1"></div>
            <button
              class="srq-go"
              (click)="store.dispatch({ type: 'OPEN_Q', q: q.id })"
            >
              פתח בעמוד התורים
            </button>
          } @else {
            <button
              class="sr-add"
              (click)="toggleQ()"
            >
              <svg
                st-icon
                name="queue"
                [size]="13"
              ></svg>
              הפעל מחדש את התור
            </button>
          }
        } @else {
          <button
            class="sr-add"
            (click)="toggleQ()"
          >
            <svg
              st-icon
              name="queue"
              [size]="13"
            ></svg>
            הפעל תור על החיפוש
          </button>
        }
      </div>
    </article>`,
})
export class SearchCardComponent {
  readonly store = inject(AppStore);
  readonly D = D;
  readonly sv = input.required<any>();
  readonly mine = input(true);
  readonly pinned = input(false);
  readonly pin = output<void>();
  readonly rename = signal(false);
  readonly nameDraft = signal('');
  private ri = viewChild<ElementRef<HTMLInputElement>>('ri');
  readonly owner = computed(() => (this.mine() ? null : analyst(this.sv().owner)));
  readonly queue = computed<any>(
    () => (this.store.st().queues || []).find((x: any) => x.searchId === this.sv().id) || null,
  );
  readonly nPend = computed(() => {
    const q = this.queue();
    return q && q.active ? STQ.pend(this.store.st() as any, q.id).length : 0;
  });
  startRename(): void {
    this.nameDraft.set(this.sv().name);
    this.rename.set(true);
    setTimeout(() => this.ri()?.nativeElement.focus());
  }
  doRename(): void {
    this.store.dispatch({ type: 'RENAME_SEARCH', id: this.sv().id, name: this.nameDraft().trim() || this.sv().name });
    this.rename.set(false);
  }
  toggleQ(): void {
    this.store.dispatch({ type: 'TOGGLE_QUEUE', search: this.sv() });
  }
  copyMine(): void {
    const s = this.sv();
    this.store.dispatch({
      type: 'SAVE_SEARCH',
      search: { ...s, name: s.name + ' — עותק שלי', shared: false, owner: 'me', subs: 0 },
    });
  }
}

/** Organism · saved searches & queues section */
@Component({
  selector: 'st-searches-section',
  standalone: true,
  imports: [IconComponent, FormsModule, NgTemplateOutlet, SkelComponent, SkelNoteComponent, SearchCardComponent],
  changeDetection: ChangeDetectionStrategy.Default,
  styles: [':host{display:contents}'],
  template: ` <div class="pfa-g sqp">
      <div class="pfa-gh">חיפושים שמורים ותורים</div>
      <div class="sq-bar">
        <div class="sq-scope">
          <button
            [class.on]="scope() === 'mine'"
            (click)="scope.set('mine')"
          >
            חיפושים שלי<em>{{ store.st().savedSearches.length }}</em>
          </button>
          <button
            [class.on]="scope() === 'team'"
            (click)="scope.set('team')"
          >
            כלל החיפושים<em>{{ TEAM.length }}</em>
          </button>
        </div>
        <div style="flex:1"></div>
        <label class="sq-find"
          ><svg
            st-icon
            name="search"
            [size]="15"
          ></svg
          ><input
            [ngModel]="qtext()"
            (ngModelChange)="qtext.set($event)"
            placeholder="סנן לפי שם או תיאור"
        /></label>
        <button
          class="sq-fav"
          [class.on]="favOnly()"
          (click)="favOnly.set(!favOnly())"
        >
          <svg
            st-icon
            name="star"
            [size]="15"
          ></svg>
          מועדפים
        </button>
        <button
          class="btn-run sm"
          (click)="store.dispatch({ type: 'OPEN_CX' })"
        >
          <svg
            st-icon
            name="plus"
            [size]="15"
          ></svg>
          חיפוש חדש
        </button>
      </div>
      <div class="sq-note">
        {{
          scope() === 'team'
            ? 'חיפושים ששמרו חוקרים אחרים. אפשר להריץ אותם ולהפעיל עליהם תור — התור משותף לכל הצוות.'
            : 'תור יושב על חיפוש שמור: הודעות חדשות שמתאימות נכנסות אליו ונשארות עד שמישהו מסמן אותן כנראו. ' +
              nActiveQ() +
              ' תורים פעילים.'
        }}
      </div>
      <div
        class="sq-grid pfa-grp"
        (scroll)="onScroll($event)"
      >
        @if (loading()) {
          <ng-container *ngTemplateOutlet="sk; context: { n: 5 }" />
        } @else if (!rows().length) {
          <div class="pg-empty wide">
            <svg
              st-icon
              name="filter"
              [size]="34"
            ></svg>
            <h4>אין חיפושים להצגה</h4>
            <p>
              {{ favOnly() ? 'אין חיפושים מועדפים בתצוגה הזו.' : 'בנה חיפוש מורכב ולחץ “שמור חיפוש” כדי שיופיע כאן.' }}
            </p>
          </div>
        } @else {
          <div class="sq-vin">
            @for (s of inf.shown(); track s.id) {
              <div [attr.data-vid]="s.id">
                <st-search-card
                  [sv]="s"
                  [mine]="scope() !== 'team'"
                  [pinned]="isFav(s)"
                  (pin)="pin(s)"
                />
              </div>
            }
          </div>
          @if (inf.busy()) {
            <ng-container *ngTemplateOutlet="sk; context: { n: 2 }" /><st-skel-note text="טוען עוד חיפושים…" />
          }
        }
      </div>
    </div>
    <ng-template
      #sk
      let-n="n"
    >
      @for (i of rng(n); track i) {
        <div class="sr sq-sk">
          <div class="sr-main">
            <span
              st-skel
              [w]="15"
              [h]="15"
              [r]="4"
            ></span>
            <div class="sq-sk-b">
              <div class="sk-l">
                <span
                  st-skel
                  [w]="skW(i, ['34%', '26%', '40%', '30%'])"
                  [h]="14"
                ></span
                ><span
                  st-skel
                  [w]="18"
                  [h]="18"
                  [r]="5"
                ></span
                ><span
                  st-skel
                  [w]="70"
                  [h]="10"
                ></span
                ><span
                  st-skel
                  [w]="90"
                  [h]="10"
                ></span>
              </div>
              <span
                st-skel
                w="100%"
                [h]="38"
                [r]="8"
              ></span>
            </div>
            <span
              st-skel
              [w]="58"
              [h]="30"
              [r]="8"
            ></span
            ><span
              st-skel
              [w]="16"
              [h]="16"
              [r]="4"
            ></span
            ><span
              st-skel
              [w]="16"
              [h]="16"
              [r]="4"
            ></span>
          </div>
        </div>
      }
    </ng-template>`,
})
export class SearchesSectionComponent {
  readonly store = inject(AppStore);
  readonly TEAM = TEAM_SEARCHES;
  skW = skW;
  rng = (n: number) => Array.from({ length: n }, (_, i) => i);
  readonly scope = signal<'mine' | 'team'>('mine');
  readonly favOnly = signal(false);
  readonly qtext = signal('');
  readonly teamPins = signal<string[]>([]);
  readonly nActiveQ = computed(() => (this.store.st().queues || []).filter((q: any) => q.active).length);
  readonly rows = computed<any[]>(() => {
    const mine = this.scope() !== 'team',
      t = this.qtext().trim(),
      pins = this.teamPins(),
      fav = this.favOnly();
    return (mine ? this.store.st().savedSearches : TEAM_SEARCHES)
      .filter((s: any) => !fav || (mine ? !!s.pinned : pins.includes(s.id)))
      .filter((s: any) => !t || (s.name + ' ' + (s.note || '')).includes(t));
  });
  readonly resetKey = computed(() => this.scope() + '|' + this.favOnly() + '|' + this.qtext().trim());
  readonly inf = new Infinite<any>(
    () => this.rows(),
    () => this.resetKey(),
    15,
    15,
  );
  loading = () => skelOwner('sq', this.resetKey(), 650);
  isFav = (s: any) => (this.scope() !== 'team' ? !!s.pinned : this.teamPins().includes(s.id));
  pin(s: any): void {
    if (this.scope() !== 'team') this.store.dispatch({ type: 'PIN_SEARCH', id: s.id });
    else this.teamPins.update((p) => (p.includes(s.id) ? p.filter((x) => x !== s.id) : [...p, s.id]));
  }
  onScroll(e: Event): void {
    const el = e.target as HTMLElement;
    if (el.scrollTop + el.clientHeight > el.scrollHeight - 500) this.inf.request();
  }
}

/** Page · profile & settings */
@Component({
  selector: 'st-profile-page',
  standalone: true,
  imports: [FormsModule, SwitchComponent, DefaultAppSelComponent, SearchesSectionComponent],
  changeDetection: ChangeDetectionStrategy.Default,
  styles: [':host{display:contents}'],
  template: ` @let s = store.st();
    @let tz = s.tz;
    <div class="pg">
      <div class="pg-body scroll">
        <div class="pfa">
          <st-searches-section />
          <div class="pfa-g">
            <div class="pfa-gh">זמן</div>
            <div class="pfa-grp">
              <div class="pfa-row">
                <div class="pfa-l">
                  <b>אזור זמן לתצוגה</b><span>כל השעות במערכת מוצגות לפי האזור שנבחר. ההמרה בקליינט בלבד.</span>
                </div>
                <div
                  class="pfa-sel"
                  [class.dis]="tz.mode === 'utc'"
                >
                  <select
                    [ngModel]="tz.mode === 'zone' ? tz.zone : ''"
                    [disabled]="tz.mode === 'utc'"
                    (ngModelChange)="setZone($event)"
                  >
                    @if (tz.mode === 'utc') {
                      <option value="">היסט ידני פעיל</option>
                    }
                    @for (z of D.zones; track z.id) {
                      <option [value]="z.id">{{ z.label }} (UTC{{ z.utc >= 0 ? '+' : '−' }}{{ abs(z.utc) }})</option>
                    }
                  </select>
                </div>
              </div>
              <div class="pfa-sub">
                <b>{{ clock() }}</b><span>הודעה שנשמרה ב־14:05 (UTC+3) תוצג כך · {{ tzLabel(tz) }}</span>
              </div>
              <div class="pfa-row">
                <div class="pfa-l"><b>היסט UTC ידני</b><span>במקום אזור מוכר</span></div>
                @if (tz.mode === 'utc') {
                  <div class="step">
                    <button (click)="setUtc(max(-12, tz.offset - 1))">−</button
                    ><b>UTC{{ tz.offset >= 0 ? '+' : '−' }}{{ abs(tz.offset) }}</b
                    ><button (click)="setUtc(min(14, tz.offset + 1))">+</button>
                  </div>
                }
                <st-switch
                  [on]="tz.mode === 'utc'"
                  (change)="toggleUtc($event)"
                />
              </div>
            </div>
          </div>
          <div class="pfa-g">
            <div class="pfa-gh">כניסה למערכת</div>
            <div class="pfa-grp">
              <div class="pfa-row">
                <div class="pfa-l"><b>אפליקציה ברירת מחדל</b><span>נטענת בכל כניסה מחדש. נשמר במחשב שלך.</span></div>
                <st-default-app-sel
                  [value]="s.defaultApp"
                  (pick)="store.dispatch({ type: 'SET_DEFAULT_APP', appId: $event })"
                />
              </div>
              <div class="pfa-row">
                <div class="pfa-l">
                  <b>פתיחת בונה החיפוש המורכב</b
                  ><span>{{
                    s.cxAutoOpen
                      ? 'הרצת חיפוש שמור מהפרופיל או מהסרגל הצדדי תפתח את חלון הבונה.'
                      : 'הרצת חיפוש שמור תציג רק את התוצאות. הבונה נפתח מהכפתור בסרגל העליון.'
                  }}</span>
                </div>
                <st-switch
                  [on]="s.cxAutoOpen"
                  (change)="store.dispatch({ type: 'SET_CX_AUTO', on: $event })"
                />
              </div>
            </div>
          </div>
          @if (N.inGroup) {
            <div class="pfa-g">
              <div class="pfa-gh">כינויים</div>
              <div class="pfa-grp">
                <div class="pfa-row">
                  <div class="pfa-l">
                    <b>הצג כינויים</b
                    ><span>{{
                      N.show
                        ? 'כינויים של קבוצת ״' +
                          N.group.name +
                          '״ מוצגים במקום השמות המקוריים, עם סימן תג. ריחוף על השם מציג את השם המקורי.'
                        : 'מוצגים שמות מקוריים. ליד אנשים שיש להם כינוי מופיע תג מתאר, והכינוי מוצג בריחוף.'
                    }}</span>
                  </div>
                  <st-switch
                    [on]="N.show"
                    (change)="N.setShow($event)"
                  />
                </div>
                <div class="pfa-sub mut">
                  קבוצת כינויים: {{ N.group.name }} · {{ N.group.members.length }} חברים · <kbd>Alt</kbd>+<kbd>I</kbd>
                </div>
              </div>
            </div>
          }
          <div class="pfa-g">
            <div class="pfa-gh">רשימת הצ׳אטים</div>
            <div class="pfa-grp">
              <div class="pfa-row">
                <div class="pfa-l">
                  <b>צמצום עמודות בבחירה</b
                  ><span>{{
                    s.usrAutoCollapse
                      ? 'בחירת משתמש תצמצם את עמודת המשתמשים, ובחירת צ׳אט תצמצם את עמודת הצ׳אטים, כדי לפנות מקום לשיחה.'
                      : 'עמודות המשתמשים והצ׳אטים נשארות פתוחות אחרי בחירה. אפשר לצמצם ידנית (Alt+U / Alt+C).'
                  }}</span>
                </div>
                <st-switch
                  [on]="s.usrAutoCollapse"
                  (change)="store.dispatch({ type: 'SET_USR_COLLAPSE', on: $event })"
                />
              </div>
              <div class="pfa-row">
                <div class="pfa-l">
                  <b>סיכום חכם</b
                  ><span
                    >סיכום בנקודות מתחת לכל צ׳אט, על בסיס ההודעות
                    {{ s.smartSum ? 'מ' + ssSpan(s.smartSum) : 'בטווח שתבחר' }}. סגור כברירת מחדל.</span
                  >
                </div>
                <div class="ss-seg">
                  @for (o of SS_OPTS; track o.v) {
                    <button
                      [class.on]="s.smartSum === o.v"
                      (click)="store.dispatch({ type: 'SET_SMART_SUM', days: o.v })"
                    >
                      {{ o.l }}
                    </button>
                  }
                </div>
              </div>
              @if (s.smartSum > 0) {
                <div class="pfa-sub mut">
                  <kbd>←</kbd> פתיחה <kbd>→</kbd> סגירה <kbd>↑</kbd><kbd>↓</kbd> מעבר בין צ׳אטים
                </div>
              }
            </div>
          </div>
          <div class="pfa-g">
            <div class="pfa-gh">קיצורי מקלדת</div>
            <div class="pfa-grp">
              @for (k of KEYS; track k[0]) {
                <div class="pfa-row">
                  <div class="pfa-l">
                    <b>{{ k[0] }}</b>
                  </div>
                  <span class="pfa-kbd">
                    @for (combo of k[1]; track $index; let i = $index) {
                      @if (i > 0) {
                        <span class="pfa-or">/</span>
                      }
                      @for (x of combo; track $index; let j = $index) {
                        @if (j > 0) {
                          +
                        }
                        <kbd>{{ x }}</kbd>
                      }
                    }
                  </span>
                </div>
              }
            </div>
          </div>
        </div>
      </div>
    </div>`,
})
export class ProfilePageComponent {
  readonly store = inject(AppStore);
  readonly D = D;
  readonly N = Nick;
  readonly KEYS = KEYS;
  readonly SS_OPTS = SS_OPTS;
  tzLabel = tzLabel;
  ssSpan = ssSpan;
  abs = Math.abs;
  max = Math.max;
  min = Math.min;
  readonly clock = computed(() => {
    this.store.st().tz;
    return TZ('14:05');
  });
  setZone(id: string): void {
    const z = D.zones.find((x) => x.id === id);
    if (z) this.store.dispatch({ type: 'SET_TZ', tz: { mode: 'zone', zone: z.id, offset: z.utc } });
  }
  setUtc(offset: number): void {
    this.store.dispatch({ type: 'SET_TZ', tz: { mode: 'utc', zone: null, offset } });
  }
  toggleUtc(v: boolean): void {
    const tz = this.store.st().tz;
    if (v) this.setUtc(tz.offset);
    else {
      const z = D.zones.find((x) => x.utc === tz.offset) || D.zones[0];
      this.store.dispatch({ type: 'SET_TZ', tz: { mode: 'zone', zone: z.id, offset: z.utc } });
    }
  }
}
