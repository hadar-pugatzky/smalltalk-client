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
  viewChild,
} from '@angular/core';
import { PeopleStore } from '@core/state/people.store';
import { TIME_ZONE } from '@core/domain/time-zone.util';
import { messageHaystack } from '@core/domain/file-content.util';
import { searchSkeleton } from '@core/ui-state/skeleton-clock.util';
import { IconComponent } from '@shared/atoms/icon/icon.component';
import { AvatarComponent } from '@shared/atoms/avatar/avatar.component';
import { MultiHighlightComponent } from '@shared/atoms/highlight/multi-highlight.component';
import { CapsuleChipComponent } from '@shared/molecules/capsules/capsule-chip.component';
import { CapsuleTagsComponent } from '@shared/molecules/capsules/capsule-tags.component';
import { SkeletonGlobalSearchRowsComponent } from '@shared/molecules/skeletons/skeleton-global-search-rows.component';
import { InfiniteSentinelComponent, Infinite } from '@shared/molecules/infinite/infinite-scroll.component';
import { KINDS, NATURAL_LANGUAGE_FIELDS, NATURAL_LANGUAGE_LABEL } from '@core/consts/query.consts';
import { NaturalLanguageParse } from '@core/types/query.types';
import { GlobalSearchResult } from '@features/layout/types/top-bar.types';
import { FILE_ICONS, GLOBAL_SEARCH_SOURCE } from '@features/layout/consts/top-bar.consts';

/** Organism part · global-search results dropdown (natural-language readout + message hits) */
@Component({
  selector: 'app-global-search-panel',
  standalone: true,
  imports: [
    IconComponent,
    AvatarComponent,
    MultiHighlightComponent,
    CapsuleChipComponent,
    CapsuleTagsComponent,
    SkeletonGlobalSearchRowsComponent,
    InfiniteSentinelComponent,
  ],
  changeDetection: ChangeDetectionStrategy.Default,
  styleUrl: './global-search-panel.component.scss',
  templateUrl: './global-search-panel.component.html',
})
export class GlobalSearchPanelComponent implements OnDestroy {
  public readonly $searchTerm = input('', { alias: 'searchTerm' });
  public readonly $parsed = input.required<NaturalLanguageParse>({ alias: 'parsed' });
  public readonly $results = input<GlobalSearchResult[]>([], { alias: 'results' });
  public readonly $keyboardIndex = input(-1, { alias: 'keyboardIndex' });
  public readonly $noApp = input(false, { alias: 'noApp' });
  public readonly pick = output<GlobalSearchResult>();
  public readonly hover = output<number>();
  private _$results = viewChild<ElementRef<HTMLElement>>('results');

  public readonly labels = NATURAL_LANGUAGE_LABEL;
  public readonly fields = NATURAL_LANGUAGE_FIELDS;
  public readonly $people = inject(PeopleStore).people;
  public readonly kinds = KINDS;
  public readonly FILE_ICONS = FILE_ICONS;
  public readonly SOURCE = GLOBAL_SEARCH_SOURCE;
  public readonly TIME_ZONE = TIME_ZONE;
  public readonly loading = searchSkeleton(() => this.$searchTerm());
  public readonly infinite = new Infinite<GlobalSearchResult>(
    () => this.$results(),
    () => this.$searchTerm(),
    20,
  );
  private _fieldTerms = (fieldKey: string) =>
    this.$parsed()
      .fields.filter((field: any) => field.fieldKey === fieldKey && !field.isNegated)
      .map((field: any) => field.word);
  public readonly $chatTerms = computed(() => this._fieldTerms('chat'));
  public readonly $senderTerms = computed(() => this._fieldTerms('sender'));
  public readonly $fileNameTerms = computed(() => this._fieldTerms('fileName'));
  public readonly $fileField = computed(() =>
    this.$parsed().fields.some(
      (field: any) => !field.isNegated && (field.fieldKey === 'kind' || field.fieldKey === 'fileName'),
    ),
  );
  public haystack = (message: any) => messageHaystack(message);

  constructor() {
    effect(() => {
      const index = this.$keyboardIndex(),
        box = this._$results()?.nativeElement;
      if (!box || index < 0) {
        return;
      }
      const element = box.children[index] as HTMLElement;
      if (!element) {
        return;
      }
      if (element.offsetTop < box.scrollTop) {
        box.scrollTop = element.offsetTop;
      } else if (element.offsetTop + element.offsetHeight > box.scrollTop + box.clientHeight) {
        box.scrollTop = element.offsetTop + element.offsetHeight - box.clientHeight;
      }
    });
  }
  public ngOnDestroy(): void {
    this.infinite.destroy();
  }
}
