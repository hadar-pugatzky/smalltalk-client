import { range } from '@core/domain/array.util';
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
  selector: 'app-saved-menu',
  standalone: true,
  imports: [FormsModule, IconComponent, OutsideDirective],
  changeDetection: ChangeDetectionStrategy.Default,
  templateUrl: './saved-menu.component.html',
  styleUrl: './saved-menu.component.scss',
})
export class SavedMenuComponent implements OnDestroy {
  public readonly $anchor = input.required<HTMLElement>({ alias: 'anchor' });
  public readonly closed = output<void>();
  public readonly store = inject(AppStore);
  private _$listEl = viewChild<ElementRef<HTMLElement>>('list');
  public readonly RH = SV_RH;
  public r!: DOMRect;
  public right = 8;
  public readonly $tab = signal<'mine' | 'team'>('mine');
  public readonly $q = signal('');
  public readonly $lim = signal(SV_PAGE);
  public readonly $loading = signal(false);
  public readonly $top = signal(0);
  public readonly $tPins = signal<string[]>([]);
  private _pinSnap = new Set<string>();
  private _tmr: any = 0;

  public readonly $qq = computed(() => this.$q().trim().toLowerCase());
  private _match = (l: SavedSearch[]) => {
    const q = this.$qq();
    return q ? l.filter((s) => (s.name || '').toLowerCase().includes(q)) : l;
  };
  public readonly $fMine = computed(() => this._match(this.store.$st().savedSearches));
  public readonly $fTeam = computed(() => this._match(TEAM_SEARCHES));
  public readonly $all = computed(() => {
    this.$tab();
    const l = this.$tab() === 'mine' ? this.$fMine() : this.$fTeam();
    const p = (s: SavedSearch) => (this._pinSnap.has(s.id) ? 1 : 0);
    return l
      .map((s, i) => [s, i] as const)
      .sort((a, b) => p(b[0]) - p(a[0]) || a[1] - b[1])
      .map((x) => x[0]);
  });
  public readonly $shown = computed(() => Math.min(this.$lim(), this.$all().length));
  public readonly $more = computed(() => this.$shown() < this.$all().length);
  public readonly $total = computed(() => this.$shown() + (this.$more() ? 3 : 0));
  public readonly $VH = computed(() => Math.min(SV_RH * 9, Math.max(SV_RH * 3, this.$total() * SV_RH)));
  public readonly $win = computed(() => {
    const t = this.$top(),
      i0 = Math.max(0, Math.floor(t / SV_RH) - 4),
      i1 = Math.min(this.$total(), Math.ceil((t + this.$VH()) / SV_RH) + 4);
    const o: number[] = [];
    range(i0, i1).forEach((i) => {
      o.push(i);
    });
    return o;
  });

  public ngOnInit(): void {
    this.r = this.$anchor().getBoundingClientRect();
    this.right = Math.min(Math.max(8, innerWidth - this.r.right), Math.max(8, innerWidth - 338));
    this._snap();
  }
  private _snap(): void {
    this._pinSnap = new Set(
      this.$tab() === 'mine'
        ? this.store
            .$st()
            .savedSearches.filter((s) => s.pinned)
            .map((s) => s.id)
        : this.$tPins(),
    );
  }
  private _reset(): void {
    clearTimeout(this._tmr);
    this.$loading.set(false);
    this.$lim.set(SV_PAGE);
    this.$top.set(0);
    const el = this._$listEl()?.nativeElement;
    if (el) {
      el.scrollTop = 0;
    }
  }
  public setTab(t: 'mine' | 'team'): void {
    this.$tab.set(t);
    this._snap();
    this._reset();
  }
  public setQ(v: string): void {
    this.$q.set(v);
    this._reset();
  }
  public isPin = (s: SavedSearch) => (this.$tab() === 'mine' ? !!s.pinned : this.$tPins().includes(s.id));
  public togglePin(s: SavedSearch): void {
    if (this.$tab() === 'mine') {
      this.store.dispatch({ type: 'PIN_SEARCH', id: s.id });
    } else {
      this.$tPins.update((p) => (p.includes(s.id) ? p.filter((x) => x !== s.id) : [...p, s.id]));
    }
  }
  public hl(name: string): [string, string, string] | null {
    const q = this.$qq();
    if (!q) {
      return null;
    }
    const i = name.toLowerCase().indexOf(q);
    if (i < 0) {
      return null;
    }
    return [name.slice(0, i), name.slice(i, i + q.length), name.slice(i + q.length)];
  }
  private _loadMore(): void {
    if (!this.$more() || this.$loading()) {
      return;
    }
    this.$loading.set(true);
    this._tmr = setTimeout(() => {
      this.$lim.update((l) => l + SV_PAGE);
      this.$loading.set(false);
    }, 450);
  }
  public onScroll(e: Event): void {
    const t = (e.currentTarget as HTMLElement).scrollTop;
    this.$top.set(t);
    if (t + this.$VH() > this.$shown() * SV_RH - SV_RH * 4) {
      this._loadMore();
    }
  }
  public ngOnDestroy(): void {
    clearTimeout(this._tmr);
  }
}
