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
import { lazyLoading, range } from '@core/ui-state/skeleton-clock.util';

/** Molecule · "read by" popover */
@Component({
  selector: 'st-read-pop',
  standalone: true,
  imports: [TickGlyphComponent, SkelComponent, AvatarComponent, PortalDirective],
  changeDetection: ChangeDetectionStrategy.Default,
  templateUrl: './read-pop.component.html',
  styleUrl: './read-pop.component.scss',
})
export class ReadPopComponent implements AfterViewInit {
  public readonly rect = input.required<DOMRect>();
  public readonly title = input('');
  public readonly sub = input('');
  public readonly rows = input<ReadRow[]>([]);
  public readonly loadKey = input('');
  public readonly closed = output<void>();
  private _el = viewChild.required<ElementRef<HTMLElement>>('el');
  public readonly pos = signal({ left: -9999, top: -9999 });
  public readonly loading = computed(() =>
    lazyLoading('pop:' + (this.loadKey() || this.title()), !!this.loadKey(), 450, 500),
  );
  public readonly skRows = computed(() => range(Math.min(4, Math.max(2, this.rows().length))));
  private _place = () => {
    const el = this._el().nativeElement,
      rect = this.rect(),
      r = el.getBoundingClientRect();
    let left = rect.right - r.width,
      top = rect.bottom + 8;
    if (left < 8) left = 8;
    if (left + r.width > innerWidth - 8) left = innerWidth - r.width - 8;
    if (top + r.height > innerHeight - 8) top = Math.max(8, rect.top - r.height - 8);
    this.pos.set({ left, top });
  };
  private _down = (e: Event) => {
    if (!this._el().nativeElement.contains(e.target as Node)) this.closed.emit();
  };
  constructor() {
    // re-place when the content swaps from skeleton to the list
    let was: boolean | null = null;
    queueMicrotask(() => {
      window.addEventListener('mousedown', this._down, true);
      window.addEventListener('scroll', this._down, true);
    });
    const iv = setInterval(() => {
      const l = this.loading();
      if (l !== was) {
        was = l;
        requestAnimationFrame(this._place);
      }
      if (!l) clearInterval(iv);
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
