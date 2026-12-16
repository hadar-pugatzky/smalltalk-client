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
import { SkelComponent } from '@shared/atoms/skeleton/skeleton.component';
import { SkelNoteComponent } from '@shared/atoms/skeleton/skel-note.component';
import { MultiHighlightComponent } from '@shared/atoms/highlight/multi-highlight.component';
import { SkelChatRowsComponent } from '@shared/molecules/skeletons/skel-chat-rows.component';
import { ChatReadTicksComponent } from '@shared/molecules/read-ticks/chat-read-ticks.component';
import { CX_SORTS } from '@core/consts/facets.consts';

/** Organism · complex-search results as chat rows (3-stage: ids → rows → matches) */
@Component({
  selector: 'app-cx-result-list',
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
  styleUrl: './cx-result-list.component.scss',
  templateUrl: './cx-result-list.component.html',
})
export class CxResultListComponent implements AfterViewChecked, OnDestroy {
  public readonly store = inject(AppStore);
  public readonly S = new CxStaged(inject(CX_API));
  private _$sent = viewChild<ElementRef<HTMLElement>>('sent');
  private _io: IntersectionObserver | null = null;
  private _observed: HTMLElement | null = null;
  public readonly sorts = CX_SORTS;
  public readonly TZ = TZ;
  public readonly skW = skW;
  public readonly $s = computed<any>(() => this.store.$st());
  public readonly $v = this.S.$s;
  public readonly $terms = computed(() => this.$s().cxRan?.terms || []);
  public readonly $nAct = computed(() => filtersActive(this.$s().cxFilters));
  public readonly $loading = computed(() => this.$v().phase === 's1');
  constructor() {
    effect(() => {
      const s = this.$s();
      this.S.bind(s.cxRan, s.cxFilters, s.cxModes, s.cxSort);
    });
  }
  public ngAfterViewChecked(): void {
    const el = this._$sent()?.nativeElement || null,
      isCan = this.$v().phase === 'ready' && !this.$v().more && this.$v().next != null;
    if (el === this._observed && !!this._io === isCan) {
      return;
    }
    this._io?.disconnect();
    this._io = null;
    this._observed = el;
    if (!el || !isCan) {
      return;
    }
    this._io = new IntersectionObserver(
      (es) => {
        if (es[0].isIntersecting) {
          this.S.loadMore();
        }
      },
      { root: el.closest('.scroll'), rootMargin: '0px 0px 160px 0px' },
    );
    this._io.observe(el);
  }
  public copyLink(): void {
    stCopy(location.href);
    this.store.dispatch({ type: 'TOAST', text: 'הקישור לתוצאות הועתק · כולל השאילתה והסינונים', icon: 'link' });
  }
  public ngOnDestroy(): void {
    this._io?.disconnect();
    this.S.destroy();
  }
}
