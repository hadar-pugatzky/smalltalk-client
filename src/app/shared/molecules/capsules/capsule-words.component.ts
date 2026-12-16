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
  selector: 'app-capsule-words',
  standalone: true,
  imports: [IconComponent, PortalDirective, FormsModule],
  changeDetection: ChangeDetectionStrategy.Default,
  templateUrl: './capsule-words.component.html',
  styleUrl: './capsule-words.component.scss',
})
export class CapsuleWordsComponent implements OnDestroy {
  public readonly $capsule = input.required<Capsule>({ alias: 'capsule' });
  public readonly $anchor = input<HTMLElement | null>(null, { alias: 'anchor' });
  public readonly closed = output<void>();
  private _$box = viewChild<ElementRef<HTMLElement>>('box');
  private _$filterInput = viewChild<ElementRef<HTMLInputElement>>('filterInput');
  public readonly width = 320;
  public top = 0;
  public right = 0;
  public readonly $searchTerm = signal('');
  public readonly $list = computed(() => {
    const searchTerm = this.$searchTerm().trim().toLowerCase(),
      words = this.$capsule().words;
    return searchTerm ? words.filter((word) => word.toLowerCase().includes(searchTerm)) : words;
  });
  private _onMouseDown = (event: MouseEvent) => {
    const box = this._$box()?.nativeElement,
      anchor = this.$anchor();
    if (box && !box.contains(event.target as Node) && !(anchor && anchor.contains(event.target as Node))) {
      this.closed.emit();
    }
  };
  private _onKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'Escape') {
      event.stopPropagation();
      this.closed.emit();
    }
  };
  public ngOnInit(): void {
    const rect = this.$anchor() ? this.$anchor()!.getBoundingClientRect() : ({ bottom: 0, right: 0 } as DOMRect);
    this.right = Math.min(Math.max(8, innerWidth - rect.right), innerWidth - this.width - 8);
    this.top = Math.min(rect.bottom + 6, innerHeight - 340);
    window.addEventListener('mousedown', this._onMouseDown);
    window.addEventListener('keydown', this._onKeyDown, true);
    setTimeout(() => this._$filterInput()?.nativeElement.focus());
  }
  public ngOnDestroy(): void {
    window.removeEventListener('mousedown', this._onMouseDown);
    window.removeEventListener('keydown', this._onKeyDown, true);
  }
}
