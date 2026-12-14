import {
  ChangeDetectionStrategy,
  Component,
  OnDestroy,
  computed,
  effect,
  inject,
  signal,
  untracked,
} from '@angular/core';
import { D, appHas, appMulti, chatInRange } from '@core/data/corpus.db';
import { Nick } from '@core/domain/nickname.util';
import { stNameMenu } from '@core/domain/name-menu.util';
import { AppStore } from '@core/state/app.store';
import { searchSkel, skelOwner } from '@core/ui-state/skeleton-clock.util';
import { IconComponent } from '@shared/atoms/icon/icon.component';
import { AvatarComponent } from '@shared/atoms/avatar/avatar.component';
import { HighlightComponent } from '@shared/atoms/highlight/highlight.component';
import { PersonNameComponent } from '@shared/molecules/person-name/person-name.component';
import { SkelSubjectRowsComponent } from '@shared/molecules/skeletons/skeletons.component';
import { InfSentinelComponent, Infinite } from '@shared/molecules/infinite/infinite-scroll.component';
import { SK_MS } from '@core/consts/skeleton-clock.consts';
import { SUBJ_SORTS } from '@features/chats/consts/subject-list.consts';

/** Organism · subject (target user) selection pane — search, sort, scored rows, pins, per-app groups */
@Component({
  selector: 'st-subject-list',
  standalone: true,
  imports: [
    IconComponent,
    AvatarComponent,
    HighlightComponent,
    PersonNameComponent,
    SkelSubjectRowsComponent,
    InfSentinelComponent,
  ],
  changeDetection: ChangeDetectionStrategy.Default,
  styles: [':host{display:contents}'],
  template: ` <div class="pane-list su">
    @if (!noApp()) {
      <div class="su-head">
        <div class="su-top">
          <svg
            st-icon
            name="user"
            [size]="16"
          ></svg>
          בחירת משתמש
          <div class="su-acts">
            @if (sel()) {
              <button
                class="cxr-b"
                title="נקה בחירה"
                (click)="store.dispatch({ type: 'CLEAR_SUBJECT' })"
              >
                <svg
                  st-icon
                  name="close"
                  [size]="13"
                ></svg>
                נקה בחירה
              </button>
            }
          </div>
        </div>
        <div class="su-srch">
          <svg
            st-icon
            name="search"
            [size]="14"
          ></svg>
          <input
            [value]="q()"
            (input)="setQ($any($event.target).value)"
            placeholder="חיפוש שם או מספר…"
          />
          @if (q()) {
            <button
              class="fr-sx"
              (click)="setQ('')"
            >
              <svg
                st-icon
                name="close"
                [size]="13"
              ></svg>
            </button>
          }
        </div>
        <div class="su-sort">
          <svg
            st-icon
            name="sort"
            [size]="13"
          ></svg
          ><span class="fr-cl">מיון</span>
          <div class="fr-seg">
            @for (x of sorts; track x.id) {
              <button
                [class.on]="sort() === x.id"
                (click)="sort.set(x.id)"
              >
                {{ x.label }}
              </button>
            }
          </div>
        </div>
      </div>
    }
    <div class="list-scroll scroll">
      @if (loading() && !noApp()) {
        <st-skel-subject-rows [n]="7" />
      }
      @if (noApp()) {
        <div class="su-noapp">
          <svg
            st-icon
            name="user"
            [size]="30"
          ></svg
          ><b>לא נבחרה אפליקציה</b><span>בחר אפליקציה בסרגל העליון כדי לראות יעדים</span>
        </div>
      }
      @if (!loading() && !noApp() && !rows().length) {
        <div class="empty-list">{{ q() ? 'אין יעד שתואם ל״' + q() + '״' : 'אין יעדים נאספים באפליקציה הזו' }}</div>
      }
      @if (!loading()) {
        @for (x of inf.shown(); track x.id; let i = $index) {
          @let on = s().subjectId === x.id;
          @let pin = pins().includes(x.id);
          @let np = nPin();
          @if (np > 0 && i === 0) {
            <div class="section-label pinlbl">
              <svg
                st-icon
                name="pin"
                [size]="12"
              ></svg>
              מוצמדים
            </div>
          }
          @if (np > 0 && i === np && !multi()) {
            <div class="section-label">כל המשתמשים</div>
          }
          @if (grpHead(i); as g) {
            <div class="section-label su-appsec">
              <i
                class="apb"
                [style.background]="g.color"
                >{{ g.letter }}</i>{{ g.name }}<span>{{ grpN(g.id) }} משתמשים</span>
            </div>
          }
          <button
            class="su-p"
            [class.on]="on"
            [class.pinned]="pin"
            (click)="store.dispatch({ type: 'PICK_SUBJECT', id: x.id, toggle: true })"
            (contextmenu)="menu($event, x.id, pin)"
          >
            <span
              class="su-dot"
              [class.on]="on"
            >
              @if (on) {
                <svg
                  st-icon
                  name="check"
                  [size]="12"
                ></svg>
              }
            </span>
            <div
              st-avatar
              [name]="x.name"
              [letter]="x.letter"
              [color]="x.color"
              [size]="34"
            ></div>
            <span class="su-b">
              <span class="su-n"
                ><st-pname
                  [id]="x.id"
                  [text]="x.baseName || x.name"
                  className="su-nm"
                  noMenu
                />
                @if (x.baseName) {
                  <bdi
                    class="su-id"
                    dir="ltr"
                    >({{ x.id }})</bdi
                  >
                }
              </span>
              <span class="su-s">
                @if (origHit(x)) {
                  מקור:
                  <st-hl
                    [text]="x.origBase"
                    [query]="q().trim()"
                  />
                  · {{ x.phone }}
                } @else {
                  {{ x.phone }}
                }
              </span>
              <span class="su-bar"><i [style.width]="barW(x) + '%'"></i></span>
            </span>
            <span class="su-r">
              <span class="su-cn">{{ nChatsIn(x) }}<small>צ׳אטים</small></span>
              @if (multi()) {
                <span class="su-apps">
                  @for (a of x.appIds; track a) {
                    <i
                      [style.background]="app(a).color"
                      [title]="app(a).name"
                      >{{ app(a).letter }}</i
                    >
                  }
                </span>
              }
            </span>
            <span
              class="pin-btn su-pin"
              [class.on]="pin"
              [title]="pin ? 'בטל הצמדה' : 'הצמד לראש הרשימה'"
              role="button"
              (click)="$event.stopPropagation(); store.dispatch({ type: 'TOGGLE_PIN_USER', id: x.id })"
              ><svg
                st-icon
                name="pin"
                [size]="13"
              ></svg
            ></span>
          </button>
        }
        @if (!noApp()) {
          <st-inf-sentinel [inf]="inf"><st-skel-subject-rows [n]="2" /></st-inf-sentinel>
        }
      }
      <div style="height:12px"></div>
    </div>
  </div>`,
})
export class SubjectListComponent implements OnDestroy {
  readonly store = inject(AppStore);
  readonly sorts = SUBJ_SORTS;
  readonly s = computed(() => this.store.st());
  readonly q = computed(() => this.s().usrSearch || '');
  readonly sort = signal('recent');
  readonly noApp = computed(() => this.s().appId === 'none');
  readonly multi = computed(() => appMulti(this.s().appId));
  readonly pins = computed(() => this.s().pinUsers || []);
  readonly appF = signal<string[]>([]);
  private ord = D.apps.map((a) => a.id);
  app = (a: string) => D.appById[a];

  nChatsIn = (x: any) =>
    x.chatIds.filter((id: string) => {
      const c = D.chatById[id];
      return c && appHas(this.s().appId, c.appId) && chatInRange(c, this.s().range);
    }).length;
  readonly pool = computed(() => {
    const s = this.s();
    if (this.noApp()) return [];
    s.range;
    return D.subjects.filter((x: any) => x.appIds.some((a: string) => appHas(s.appId, a)) && this.nChatsIn(x) > 0);
  });
  readonly rows = computed(() => {
    Nick.version();
    const term = this.q().trim().toLowerCase(),
      multi = this.multi(),
      appF = this.appF(),
      sort = this.sort(),
      pins = this.pins(),
      ord = this.ord;
    let list: any[] = term
      ? this.pool().filter((x: any) => (x.name + ' ' + (x.origName || '') + ' ' + x.phone).toLowerCase().includes(term))
      : this.pool().slice();
    if (multi && appF.length) list = list.filter((x) => appF.includes(x.appIds[0]));
    if (sort === 'name') list.sort((a, b) => a.name.localeCompare(b.name, 'he'));
    else if (sort === 'recent') list.sort((a, b) => (b.lastIso || '').localeCompare(a.lastIso || ''));
    else list.sort((a, b) => this.nChatsIn(b) - this.nChatsIn(a));
    if (multi) list.sort((a, b) => ord.indexOf(a.appIds[0]) - ord.indexOf(b.appIds[0]));
    const rank = (x: any) => {
      const i = pins.indexOf(x.id);
      return i < 0 ? 1e6 : i;
    };
    list.sort((a, b) => rank(a) - rank(b));
    return list;
  });
  readonly nPin = computed(() => this.rows().filter((x) => this.pins().includes(x.id)).length);
  private qLoading = searchSkel(() => this.q());
  readonly loading = computed(
    () =>
      skelOwner('usr', this.s().appId + '|' + this.sort() + '|' + JSON.stringify(this.s().range || null), SK_MS.usr) ||
      this.qLoading(),
  );
  readonly top = computed(() => Math.max(1, ...this.pool().map((x: any) => x.nMsgs)));
  readonly sel = computed(() => (this.s().subjectId ? D.subjectById[this.s().subjectId!] : null));
  readonly inf = new Infinite<any>(
    () => this.rows(),
    () =>
      this.q() +
      '|' +
      this.sort() +
      '|' +
      this.s().appId +
      '|' +
      this.appF().join(',') +
      '|' +
      JSON.stringify(this.s().range || null),
    20,
  );

  constructor() {
    effect(() => {
      this.s().appId;
      untracked(() => this.appF.set([]));
    });
  }
  setQ(v: string): void {
    this.store.dispatch({ type: 'SET', usrSearch: v });
  }
  barW = (x: any) => Math.max(5, Math.round((100 * x.nMsgs) / this.top()));
  grpHead(i: number): any {
    const rows = this.rows(),
      np = this.nPin();
    if (!this.multi() || i < np) return null;
    const ga = rows[i]?.appIds[0];
    return i === np || rows[i - 1].appIds[0] !== ga ? D.appById[ga] : null;
  }
  grpN = (id: string) =>
    this.rows()
      .slice(this.nPin())
      .filter((x) => x.appIds[0] === id).length;
  origHit(x: any): boolean {
    const t = this.q().trim().toLowerCase(),
      o = x.origBase || '';
    return !!t && !!x.nick && !(x.baseName || '').toLowerCase().includes(t) && o.toLowerCase().includes(t);
  }
  menu(e: MouseEvent, id: string, pin: boolean): void {
    const extra = [
      {
        icon: 'pin',
        label: pin ? 'בטל הצמדה' : 'הצמד לראש הרשימה',
        onClick: () => this.store.dispatch({ type: 'TOGGLE_PIN_USER', id }),
      },
    ];
    if (!stNameMenu(e, id, extra)) {
      e.preventDefault();
      this.store.dispatch({ type: 'TOGGLE_PIN_USER', id });
    }
  }
  ngOnDestroy(): void {
    this.inf.destroy();
  }
}
