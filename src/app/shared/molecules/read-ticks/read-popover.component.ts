import {
  Component,
  ChangeDetectionStrategy,
  AfterViewInit,
  input,
  output,
  viewChild,
  ElementRef,
  signal,
  computed,
  HostListener,
} from '@angular/core';
import { TickGlyphComponent } from './tick-glyph.component';
import { SkeletonComponent } from '@shared/atoms/skeleton/skeleton.component';
import { AvatarComponent } from '@shared/atoms/avatar/avatar.component';
import { PortalDirective } from '@shared/atoms/portal/portal.directive';
import { ReadRow } from '@shared/types/read-ticks.types';
import { range } from '@core/domain/array.util';
import { lazyLoading } from '@core/ui-state/skeleton-clock.util';
import { StopClickDirective } from '@shared/atoms/stop-click/stop-click.directive';

/** Molecule · "read by" popover */
@Component({
  selector: 'app-read-popover',
  standalone: true,
  imports: [StopClickDirective, TickGlyphComponent, SkeletonComponent, AvatarComponent, PortalDirective],
  changeDetection: ChangeDetectionStrategy.Default,
  templateUrl: './read-popover.component.html',
  styleUrl: './read-popover.component.scss',
})
export class ReadPopoverComponent implements AfterViewInit {
  public readonly $rect = input.required<DOMRect>({ alias: 'rect' });
  public readonly $title = input('', { alias: 'title' });
  public readonly $subtitle = input('', { alias: 'subtitle' });
  public readonly $rows = input<ReadRow[]>([], { alias: 'rows' });
  public readonly $loadKey = input('', { alias: 'loadKey' });
  public readonly closed = output<void>();
  private _$element = viewChild.required<ElementRef<HTMLElement>>('popoverElement');
  public readonly $position = signal({ left: -9999, top: -9999 });
  public readonly $loading = computed(() =>
    lazyLoading('pop:' + (this.$loadKey() || this.$title()), !!this.$loadKey(), 450, 500),
  );
  public readonly $skeletonRows = computed(() => range(Math.min(4, Math.max(2, this.$rows().length))));
  private _place = () => {
    const element = this._$element().nativeElement,
      rect = this.$rect(),
      anchorRect = element.getBoundingClientRect();
    /* keep 8px off the left/right edges; flip above the anchor when there is no room below */
    const startLeft = Math.max(8, rect.right - anchorRect.width);
    const left = startLeft + anchorRect.width > innerWidth - 8 ? innerWidth - anchorRect.width - 8 : startLeft;
    const below = rect.bottom + 8;
    const top = below + anchorRect.height > innerHeight - 8 ? Math.max(8, rect.top - anchorRect.height - 8) : below;
    this.$position.set({ left, top });
  };
  private _down = (event: Event) => {
    if (!this._$element().nativeElement.contains(event.target as Node)) {
      this.closed.emit();
    }
  };
  constructor() {
    // re-place when the content swaps from skeleton to the list
    const seen: { isWas: boolean | null } = { isWas: null };
    queueMicrotask(() => {
      window.addEventListener('mousedown', this._down, true);
      window.addEventListener('scroll', this._down, true);
    });
    const interval = setInterval(() => {
      const isLoading = this.$loading();
      if (isLoading !== seen.isWas) {
        seen.isWas = isLoading;
        requestAnimationFrame(this._place);
      }
      if (!isLoading) {
        clearInterval(interval);
      }
    }, 60);
  }
  public ngAfterViewInit(): void {
    requestAnimationFrame(this._place);
  }
  @HostListener('window:keydown.escape') @HostListener('window:resize') public close(): void {
    this.closed.emit();
  }
  public ngOnDestroy(): void {
    window.removeEventListener('mousedown', this._down, true);
    window.removeEventListener('scroll', this._down, true);
  }
}
