import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  OnDestroy,
  computed,
  effect,
  input,
  output,
  viewChild,
} from '@angular/core';
import { D, TZ } from '@core/data/corpus.db';
import { stHay } from '@core/domain/file-content.util';
import { searchSkel } from '@core/ui-state/skeleton-clock.util';
import { IconComponent } from '@shared/atoms/icon/icon.component';
import { AvatarComponent } from '@shared/atoms/avatar/avatar.component';
import { MultiHighlightComponent } from '@shared/atoms/highlight/multi-highlight.component';
import { CapChipComponent } from '@shared/molecules/capsules/cap-chip.component';
import { CapTagsComponent } from '@shared/molecules/capsules/cap-tags.component';
import { SkelGsRowsComponent } from '@shared/molecules/skeletons/skel-gs-rows.component';
import { InfSentinelComponent, Infinite } from '@shared/molecules/infinite/infinite-scroll.component';
import { KINDS, NL_FIELDS, NL_LABEL } from '@core/consts/query.consts';
import { NlParse } from '@core/types/query.types';
import { GsResult } from '@features/layout/types/top-bar.types';
import { FILE_IC, GS_SRC } from '@features/layout/consts/top-bar.consts';

/** Organism part · global-search results dropdown (natural-language readout + message hits) */
@Component({
  selector: 'st-gs-panel',
  standalone: true,
  imports: [
    IconComponent,
    AvatarComponent,
    MultiHighlightComponent,
    CapChipComponent,
    CapTagsComponent,
    SkelGsRowsComponent,
    InfSentinelComponent,
  ],
  changeDetection: ChangeDetectionStrategy.Default,
  styleUrl: './global-search-panel.component.scss',
  templateUrl: './global-search-panel.component.html',
})
export class GlobalSearchPanelComponent implements OnDestroy {
  readonly query = input('');
  readonly parsed = input.required<NlParse>();
  readonly results = input<GsResult[]>([]);
  readonly kbdIndex = input(-1);
  readonly noApp = input(false);
  readonly pick = output<GsResult>();
  readonly hover = output<number>();
  private res = viewChild<ElementRef<HTMLElement>>('res');

  readonly L = NL_LABEL;
  readonly F = NL_FIELDS;
  readonly P = D.P;
  readonly K = KINDS;
  readonly FI = FILE_IC;
  readonly SRC = GS_SRC;
  readonly TZ = TZ;
  readonly loading = searchSkel(() => this.query());
  readonly inf = new Infinite<GsResult>(
    () => this.results(),
    () => this.query(),
    20,
  );
  private fterms = (fk: string) =>
    this.parsed()
      .fields.filter((t: any) => t.fk === fk && !t.neg)
      .map((t: any) => t.w);
  readonly chatTerms = computed(() => this.fterms('chat'));
  readonly senderTerms = computed(() => this.fterms('sender'));
  readonly fnameTerms = computed(() => this.fterms('fname'));
  readonly fileField = computed(() =>
    this.parsed().fields.some((t: any) => !t.neg && (t.fk === 'kind' || t.fk === 'fname')),
  );
  hay = (m: any) => stHay(m);

  constructor() {
    effect(() => {
      const k = this.kbdIndex(),
        box = this.res()?.nativeElement;
      if (!box || k < 0) return;
      const el = box.children[k] as HTMLElement;
      if (!el) return;
      if (el.offsetTop < box.scrollTop) box.scrollTop = el.offsetTop;
      else if (el.offsetTop + el.offsetHeight > box.scrollTop + box.clientHeight)
        box.scrollTop = el.offsetTop + el.offsetHeight - box.clientHeight;
    });
  }
  ngOnDestroy(): void {
    this.inf.destroy();
  }
}
