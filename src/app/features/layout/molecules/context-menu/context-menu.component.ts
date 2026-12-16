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
import { StopClickDirective } from '@shared/atoms/stop-click/stop-click.directive';

/** Molecule · right-click menu, clamped to the viewport. */
@Component({
  selector: 'app-context-menu',
  standalone: true,
  imports: [StopClickDirective, IconComponent],
  changeDetection: ChangeDetectionStrategy.Default,
  templateUrl: './context-menu.component.html',
  styleUrl: './context-menu.component.scss',
})
export class ContextMenuComponent implements AfterViewInit {
  public readonly $x = input(0, { alias: 'x' });
  public readonly $y = input(0, { alias: 'y' });
  public readonly $items = input<MenuItem[]>([], { alias: 'items' });
  public readonly $head = input<string | undefined>(undefined, { alias: 'head' });
  public readonly closed = output<void>();
  private _$el = viewChild.required<ElementRef<HTMLElement>>('el');
  public readonly $pos = signal({ left: 0, top: 0, visible: false });
  private _opened = 0;

  public ngAfterViewInit(): void {
    this._opened = performance.now();
    const r = this._$el().nativeElement.getBoundingClientRect();
    /* keep the menu 8px inside the window */
    const left = this.$x() + r.width > innerWidth - 8 ? innerWidth - r.width - 8 : this.$x();
    const top = this.$y() + r.height > innerHeight - 8 ? innerHeight - r.height - 8 : this.$y();
    setTimeout(() => this.$pos.set({ left, top, visible: true }));
  }
  public pick(it: MenuItem): void {
    if (it.disabled) {
      return;
    }
    it.onClick && it.onClick();
    this.closed.emit();
  }
  /** the opening right-click itself bubbles to window — ignore events in the first frames */
  @HostListener('window:click')
  @HostListener('window:contextmenu')
  public away(): void {
    if (performance.now() - this._opened > 30) {
      this.closed.emit();
    }
  }
  @HostListener('window:keydown.escape') public esc(): void {
    this.closed.emit();
  }
}
