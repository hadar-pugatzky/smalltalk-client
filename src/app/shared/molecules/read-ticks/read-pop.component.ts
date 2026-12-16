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
import { SkelComponent } from '@shared/atoms/skeleton/skeleton.component';
import { AvatarComponent } from '@shared/atoms/avatar/avatar.component';
import { PortalDirective } from '@shared/atoms/portal/portal.directive';
import { ReadRow } from '@shared/types/read-ticks.types';
import { range } from '@core/domain/array.util';
import { lazyLoading } from '@core/ui-state/skeleton-clock.util';
import { StopClickDirective } from '@shared/atoms/stop-click/stop-click.directive';

/** Molecule · "read by" popover */
@Component({
  selector: 'app-read-pop',
  standalone: true,
  imports: [StopClickDirective, TickGlyphComponent, SkelComponent, AvatarComponent, PortalDirective],
  changeDetection: ChangeDetectionStrategy.Default,
  templateUrl: './read-pop.component.html',
  styleUrl: './read-pop.component.scss',
})
export class ReadPopComponent implements AfterViewInit {
  public readonly $rect = input.required<DOMRect>({ alias: 'rect' });
  public readonly $title = input('', { alias: 'title' });
  public readonly $sub = input('', { alias: 'sub' });
  public readonly $rows = input<ReadRow[]>([], { alias: 'rows' });
  public readonly $loadKey = input('', { alias: 'loadKey' });
  public readonly closed = output<void>();
  private _$el = viewChild.required<ElementRef<HTMLElement>>('el');
  public readonly $pos = signal({ left: -9999, top: -9999 });
  public readonly $loading = computed(() =>
    lazyLoading('pop:' + (this.$loadKey() || this.$title()), !!this.$loadKey(), 450, 500),
  );
  public readonly $skRows = computed(() => range(Math.min(4, Math.max(2, this.$rows().length))));
  private _place = () => {
    const el = this._$el().nativeElement,
      rect = this.$rect(),
      r = el.getBoundingClientRect();
    /* keep 8px off the left/right edges; flip above the anchor when there is no room below */
    const left0 = Math.max(8, rect.right - r.width);
    const left = left0 + r.width > innerWidth - 8 ? innerWidth - r.width - 8 : left0;
    const below = rect.bottom + 8;
    const top = below + r.height > innerHeight - 8 ? Math.max(8, rect.top - r.height - 8) : below;
    this.$pos.set({ left, top });
  };
  private _down = (e: Event) => {
    if (!this._$el().nativeElement.contains(e.target as Node)) {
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
    const iv = setInterval(() => {
      const isL = this.$loading();
      if (isL !== seen.isWas) {
        seen.isWas = isL;
        requestAnimationFrame(this._place);
      }
      if (!isL) {
        clearInterval(iv);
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
