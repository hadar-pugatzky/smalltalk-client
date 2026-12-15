import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  HostListener,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { IconComponent } from '@shared/atoms/icon/icon.component';
import { MenuItem } from '@core/types/ui.types';

/** Molecule · right-click menu, clamped to the viewport. */
@Component({
  selector: 'st-context-menu',
  standalone: true,
  imports: [IconComponent],
  changeDetection: ChangeDetectionStrategy.Default,
  templateUrl: './context-menu.component.html',
  styleUrl: './context-menu.component.scss',
})
export class ContextMenuComponent implements AfterViewInit {
  public readonly x = input(0);
  public readonly y = input(0);
  public readonly items = input<MenuItem[]>([]);
  public readonly head = input<string | undefined>();
  public readonly closed = output<void>();
  private _el = viewChild.required<ElementRef<HTMLElement>>('el');
  public readonly pos = signal({ left: 0, top: 0, visible: false });
  private _opened = 0;

  public ngAfterViewInit(): void {
    this._opened = performance.now();
    const r = this._el().nativeElement.getBoundingClientRect();
    let left = this.x(),
      top = this.y();
    if (left + r.width > innerWidth - 8) left = innerWidth - r.width - 8;
    if (top + r.height > innerHeight - 8) top = innerHeight - r.height - 8;
    setTimeout(() => this.pos.set({ left, top, visible: true }));
  }
  public pick(it: MenuItem): void {
    if (it.disabled) return;
    it.onClick && it.onClick();
    this.closed.emit();
  }
  /** the opening right-click itself bubbles to window — ignore events in the first frames */
  @HostListener('window:click')
  @HostListener('window:contextmenu')
  public away(): void {
    if (performance.now() - this._opened > 30) this.closed.emit();
  }
  @HostListener('window:keydown.escape') public esc(): void {
    this.closed.emit();
  }
}
