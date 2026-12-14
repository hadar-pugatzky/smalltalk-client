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
import { MenuItem } from '@core/services/context-menu.types';

/** Molecule · right-click menu, clamped to the viewport. */
@Component({
  selector: 'st-context-menu',
  standalone: true,
  imports: [IconComponent],
  changeDetection: ChangeDetectionStrategy.Default,
  template: ` <div
    #el
    class="ctx-menu"
    [style.left.px]="pos().left"
    [style.top.px]="pos().top"
    [style.visibility]="pos().visible ? 'visible' : 'hidden'"
    (click)="$event.stopPropagation()"
    (contextmenu)="$event.preventDefault()"
  >
    @if (head()) {
      <div class="ctx-head">{{ head() }}</div>
    }
    @for (it of items(); track $index) {
      @if (it.sep) {
        <div class="ctx-sep"></div>
      } @else {
        <button
          class="ctx-item"
          [class.danger]="it.danger"
          [class.disabled]="it.disabled"
          (click)="pick(it)"
        >
          <span class="ci"
            ><svg
              st-icon
              [name]="it.icon"
              [size]="18"
            ></svg
          ></span>
          <span>{{ it.label }}</span>
          @if (it.shortcut) {
            <span class="sc">{{ it.shortcut }}</span>
          }
        </button>
      }
    }
  </div>`,
})
export class ContextMenuComponent implements AfterViewInit {
  readonly x = input(0);
  readonly y = input(0);
  readonly items = input<MenuItem[]>([]);
  readonly head = input<string | undefined>();
  readonly closed = output<void>();
  private el = viewChild.required<ElementRef<HTMLElement>>('el');
  readonly pos = signal({ left: 0, top: 0, visible: false });
  private opened = 0;

  ngAfterViewInit(): void {
    this.opened = performance.now();
    const r = this.el().nativeElement.getBoundingClientRect();
    let left = this.x(),
      top = this.y();
    if (left + r.width > innerWidth - 8) left = innerWidth - r.width - 8;
    if (top + r.height > innerHeight - 8) top = innerHeight - r.height - 8;
    setTimeout(() => this.pos.set({ left, top, visible: true }));
  }
  pick(it: MenuItem): void {
    if (it.disabled) return;
    it.onClick && it.onClick();
    this.closed.emit();
  }
  /** the opening right-click itself bubbles to window — ignore events in the first frames */
  @HostListener('window:click')
  @HostListener('window:contextmenu')
  away(): void {
    if (performance.now() - this.opened > 30) this.closed.emit();
  }
  @HostListener('window:keydown.escape') esc(): void {
    this.closed.emit();
  }
}
