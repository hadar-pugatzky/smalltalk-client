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
  private _$element = viewChild.required<ElementRef<HTMLElement>>('menuElement');
  public readonly $position = signal({ left: 0, top: 0, visible: false });
  private _opened = 0;

  public ngAfterViewInit(): void {
    this._opened = performance.now();
    const rect = this._$element().nativeElement.getBoundingClientRect();
    /* keep the menu 8px inside the window */
    const left = this.$x() + rect.width > innerWidth - 8 ? innerWidth - rect.width - 8 : this.$x();
    const top = this.$y() + rect.height > innerHeight - 8 ? innerHeight - rect.height - 8 : this.$y();
    setTimeout(() => this.$position.set({ left, top, visible: true }));
  }
  public pick(item: MenuItem): void {
    if (item.disabled) {
      return;
    }
    item.onClick && item.onClick();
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
  @HostListener('window:keydown.escape') public escape(): void {
    this.closed.emit();
  }
}
