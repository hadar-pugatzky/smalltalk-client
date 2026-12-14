import {
  Component,
  ChangeDetectionStrategy,
  OnDestroy,
  input,
  output,
  viewChild,
  ElementRef,
  signal,
  computed,
} from '@angular/core';
import { IconComponent } from '@shared/atoms/icon/icon.component';
import { PortalDirective } from '@shared/atoms/portal/portal.directive';
import { FormsModule } from '@angular/forms';
import { Capsule } from '@core/types/capsules.types';

/** Molecule · the words inside one capsule (filterable — a capsule can hold hundreds) */
@Component({
  selector: 'st-cap-words',
  standalone: true,
  imports: [IconComponent, PortalDirective, FormsModule],
  changeDetection: ChangeDetectionStrategy.Default,
  templateUrl: './cap-words.component.html',
  styleUrl: './cap-words.component.scss',
})
export class CapWordsComponent implements OnDestroy {
  readonly cap = input.required<Capsule>();
  readonly anchor = input<HTMLElement | null>(null);
  readonly closed = output<void>();
  private box = viewChild<ElementRef<HTMLElement>>('box');
  private f = viewChild<ElementRef<HTMLInputElement>>('f');
  readonly W = 320;
  top = 0;
  right = 0;
  readonly flt = signal('');
  readonly list = computed(() => {
    const t = this.flt().trim().toLowerCase(),
      w = this.cap().words;
    return t ? w.filter((x) => x.toLowerCase().includes(t)) : w;
  });
  private h = (e: MouseEvent) => {
    const b = this.box()?.nativeElement,
      a = this.anchor();
    if (b && !b.contains(e.target as Node) && !(a && a.contains(e.target as Node))) this.closed.emit();
  };
  private k = (e: KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.stopPropagation();
      this.closed.emit();
    }
  };
  ngOnInit(): void {
    const r = this.anchor() ? this.anchor()!.getBoundingClientRect() : ({ bottom: 0, right: 0 } as DOMRect);
    this.right = Math.min(Math.max(8, innerWidth - r.right), innerWidth - this.W - 8);
    this.top = Math.min(r.bottom + 6, innerHeight - 340);
    window.addEventListener('mousedown', this.h);
    window.addEventListener('keydown', this.k, true);
    setTimeout(() => this.f()?.nativeElement.focus());
  }
  ngOnDestroy(): void {
    window.removeEventListener('mousedown', this.h);
    window.removeEventListener('keydown', this.k, true);
  }
}
