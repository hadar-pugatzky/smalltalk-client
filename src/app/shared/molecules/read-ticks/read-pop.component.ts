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
  readonly rect = input.required<DOMRect>();
  readonly title = input('');
  readonly sub = input('');
  readonly rows = input<ReadRow[]>([]);
  readonly loadKey = input('');
  readonly closed = output<void>();
  private el = viewChild.required<ElementRef<HTMLElement>>('el');
  readonly pos = signal({ left: -9999, top: -9999 });
  readonly loading = computed(() => lazyLoading('pop:' + (this.loadKey() || this.title()), !!this.loadKey(), 450, 500));
  readonly skRows = computed(() => range(Math.min(4, Math.max(2, this.rows().length))));
  private place = () => {
    const el = this.el().nativeElement,
      rect = this.rect(),
      r = el.getBoundingClientRect();
    let left = rect.right - r.width,
      top = rect.bottom + 8;
    if (left < 8) left = 8;
    if (left + r.width > innerWidth - 8) left = innerWidth - r.width - 8;
    if (top + r.height > innerHeight - 8) top = Math.max(8, rect.top - r.height - 8);
    this.pos.set({ left, top });
  };
  private down = (e: Event) => {
    if (!this.el().nativeElement.contains(e.target as Node)) this.closed.emit();
  };
  constructor() {
    // re-place when the content swaps from skeleton to the list
    let was: boolean | null = null;
    queueMicrotask(() => {
      window.addEventListener('mousedown', this.down, true);
      window.addEventListener('scroll', this.down, true);
    });
    const iv = setInterval(() => {
      const l = this.loading();
      if (l !== was) {
        was = l;
        requestAnimationFrame(this.place);
      }
      if (!l) clearInterval(iv);
    }, 60);
  }
  ngAfterViewInit(): void {
    requestAnimationFrame(this.place);
  }
  @HostListener('window:keydown.escape') @HostListener('window:resize') close(): void {
    this.closed.emit();
  }
  ngOnDestroy(): void {
    window.removeEventListener('mousedown', this.down, true);
    window.removeEventListener('scroll', this.down, true);
  }
}
