import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  OnDestroy,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TEAM_SEARCHES } from '@core/domain/saved-searches.model';
import { AppStore } from '@core/state/app.store';
import { IconComponent } from '@shared/atoms/icon/icon.component';
import { OutsideDirective } from '@shared/atoms/outside/outside.directive';
import { SavedSearch } from '@core/types/saved-searches.types';
import { SV_PAGE, SV_RH } from '@features/layout/consts/saved-menu.consts';

/** Molecule · saved-searches quick menu (mine / team), virtualized with paged loading */
@Component({
  selector: 'st-saved-menu',
  standalone: true,
  imports: [FormsModule, IconComponent, OutsideDirective],
  changeDetection: ChangeDetectionStrategy.Default,
  template: ` <div
    class="dd dd-saved"
    [style.top.px]="r.bottom + 6"
    [style.right.px]="right"
    (stOutside)="closed.emit()"
  >
    <div class="sv-tabs">
      <button
        [class.on]="tab() === 'mine'"
        (click)="setTab('mine')"
      >
        שלי <span>{{ fMine().length }}</span>
      </button>
      <button
        [class.on]="tab() === 'team'"
        (click)="setTab('team')"
      >
        כלל החיפושים <span>{{ fTeam().length }}</span>
      </button>
    </div>
    <div class="sv-q">
      <svg
        st-icon
        name="search"
        [size]="14"
      ></svg>
      <input
        autofocus
        [ngModel]="q()"
        (ngModelChange)="setQ($event)"
        placeholder="חיפוש לפי שם…"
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
    @if (!all().length) {
      <div class="cxs-empty">
        {{
          qq()
            ? 'לא נמצא חיפוש בשם “' + q().trim() + '”'
            : tab() === 'mine'
              ? 'אין עדיין חיפושים שמורים'
              : 'אין חיפושים משותפים'
        }}
      </div>
    } @else {
      <div
        #list
        class="sv-vlist"
        [style.height.px]="VH()"
        (scroll)="onScroll($event)"
      >
        <div
          [style.height.px]="total() * RH"
          style="position:relative"
        >
          @for (i of win(); track i) {
            @if (i < shown()) {
              @let s = all()[i];
              <div
                class="cxs-row sv-vrow"
                [style.top.px]="i * RH"
                title="הרץ את החיפוש"
                (click)="closed.emit(); store.dispatch({ type: 'LOAD_SEARCH', search: s })"
              >
                <button
                  class="sv-pin"
                  [class.on]="isPin(s)"
                  [title]="isPin(s) ? 'הסר ממועדפים' : 'הוסף למועדפים'"
                  (click)="$event.stopPropagation(); togglePin(s)"
                >
                  <svg
                    st-icon
                    name="star"
                    [size]="14"
                  ></svg>
                </button>
                <span class="cxs-nm">
                  @if (hl(s.name); as h) {
                    {{ h[0] }}<mark>{{ h[1] }}</mark
                    >{{ h[2] }}
                  } @else {
                    {{ s.name }}
                  }
                </span>
                @if (tab() === 'mine') {
                  <button
                    class="cxw-b"
                    title="ערוך בחיפוש המורכב"
                    (click)="
                      $event.stopPropagation(); closed.emit(); store.dispatch({ type: 'EDIT_SEARCH', search: s })
                    "
                  >
                    <svg
                      st-icon
                      name="edit"
                      [size]="14"
                    ></svg>
                  </button>
                } @else {
                  <button
                    class="cxw-b sv-dup"
                    title="שכפל לחיפושים שלי"
                    (click)="
                      $event.stopPropagation();
                      store.dispatch({ type: 'DUP_SEARCH', search: s });
                      setQ('');
                      setTab('mine')
                    "
                  >
                    <svg
                      st-icon
                      name="copy"
                      [size]="14"
                    ></svg>
                  </button>
                }
              </div>
            } @else {
              <div
                class="cxs-row cxs-sk sv-vrow"
                [style.top.px]="i * RH"
              >
                <span
                  class="sv-skb"
                  [style.width]="40 + ((i * 37) % 45) + '%'"
                ></span>
              </div>
            }
          }
        </div>
      </div>
    }
    <div class="cxs-foot">
      <button (click)="closed.emit(); store.dispatch({ type: 'OPEN_CX' })">
        <svg
          st-icon
          name="plus"
          [size]="15"
        ></svg>
        בנה חיפוש חדש ושמור אותו
      </button>
      <button (click)="closed.emit(); store.dispatch({ type: 'SET', page: 'profile' })">
        <svg
          st-icon
          name="user"
          [size]="15"
        ></svg>
        ניהול חיפושים ותורים
      </button>
    </div>
  </div>`,
})
export class SavedMenuComponent implements OnDestroy {
  readonly anchor = input.required<HTMLElement>();
  readonly closed = output<void>();
  readonly store = inject(AppStore);
  private listEl = viewChild<ElementRef<HTMLElement>>('list');
  readonly RH = SV_RH;
  r!: DOMRect;
  right = 8;
  readonly tab = signal<'mine' | 'team'>('mine');
  readonly q = signal('');
  readonly lim = signal(SV_PAGE);
  readonly loading = signal(false);
  readonly top = signal(0);
  readonly tPins = signal<string[]>([]);
  private pinSnap = new Set<string>();
  private tmr: any = 0;

  readonly qq = computed(() => this.q().trim().toLowerCase());
  private match = (l: SavedSearch[]) => {
    const q = this.qq();
    return q ? l.filter((s) => (s.name || '').toLowerCase().includes(q)) : l;
  };
  readonly fMine = computed(() => this.match(this.store.st().savedSearches));
  readonly fTeam = computed(() => this.match(TEAM_SEARCHES));
  readonly all = computed(() => {
    this.tab();
    const l = this.tab() === 'mine' ? this.fMine() : this.fTeam();
    const p = (s: SavedSearch) => (this.pinSnap.has(s.id) ? 1 : 0);
    return l
      .map((s, i) => [s, i] as const)
      .sort((a, b) => p(b[0]) - p(a[0]) || a[1] - b[1])
      .map((x) => x[0]);
  });
  readonly shown = computed(() => Math.min(this.lim(), this.all().length));
  readonly more = computed(() => this.shown() < this.all().length);
  readonly total = computed(() => this.shown() + (this.more() ? 3 : 0));
  readonly VH = computed(() => Math.min(SV_RH * 9, Math.max(SV_RH * 3, this.total() * SV_RH)));
  readonly win = computed(() => {
    const t = this.top(),
      i0 = Math.max(0, Math.floor(t / SV_RH) - 4),
      i1 = Math.min(this.total(), Math.ceil((t + this.VH()) / SV_RH) + 4);
    const o: number[] = [];
    for (let i = i0; i < i1; i++) o.push(i);
    return o;
  });

  ngOnInit(): void {
    this.r = this.anchor().getBoundingClientRect();
    this.right = Math.min(Math.max(8, innerWidth - this.r.right), Math.max(8, innerWidth - 338));
    this.snap();
  }
  private snap(): void {
    this.pinSnap = new Set(
      this.tab() === 'mine'
        ? this.store
            .st()
            .savedSearches.filter((s) => s.pinned)
            .map((s) => s.id)
        : this.tPins(),
    );
  }
  private reset(): void {
    clearTimeout(this.tmr);
    this.loading.set(false);
    this.lim.set(SV_PAGE);
    this.top.set(0);
    const el = this.listEl()?.nativeElement;
    if (el) el.scrollTop = 0;
  }
  setTab(t: 'mine' | 'team'): void {
    this.tab.set(t);
    this.snap();
    this.reset();
  }
  setQ(v: string): void {
    this.q.set(v);
    this.reset();
  }
  isPin = (s: SavedSearch) => (this.tab() === 'mine' ? !!s.pinned : this.tPins().includes(s.id));
  togglePin(s: SavedSearch): void {
    if (this.tab() === 'mine') this.store.dispatch({ type: 'PIN_SEARCH', id: s.id });
    else this.tPins.update((p) => (p.includes(s.id) ? p.filter((x) => x !== s.id) : [...p, s.id]));
  }
  hl(name: string): [string, string, string] | null {
    const q = this.qq();
    if (!q) return null;
    const i = name.toLowerCase().indexOf(q);
    if (i < 0) return null;
    return [name.slice(0, i), name.slice(i, i + q.length), name.slice(i + q.length)];
  }
  private loadMore(): void {
    if (!this.more() || this.loading()) return;
    this.loading.set(true);
    this.tmr = setTimeout(() => {
      this.lim.update((l) => l + SV_PAGE);
      this.loading.set(false);
    }, 450);
  }
  onScroll(e: Event): void {
    const t = (e.currentTarget as HTMLElement).scrollTop;
    this.top.set(t);
    if (t + this.VH() > this.shown() * SV_RH - SV_RH * 4) this.loadMore();
  }
  ngOnDestroy(): void {
    clearTimeout(this.tmr);
  }
}
