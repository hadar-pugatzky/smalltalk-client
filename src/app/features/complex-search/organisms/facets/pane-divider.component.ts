import { Component, ChangeDetectionStrategy, input, output, computed, inject, ElementRef } from '@angular/core';
import { IconComponent } from '@shared/atoms/icon/icon.component';
import { PANE_DIVIDER_TITLES } from '@features/complex-search/consts/facets.consts';

/** Atom · edge strip per pane: click toggles, drag toward the pane collapses, drag away resizes */
/** a `display: contents` wrapper has no box of its own: descend to its last child until one does */
function innerPane(element: HTMLElement | null): HTMLElement | null {
  return element && getComputedStyle(element).display === 'contents'
    ? innerPane(element.lastElementChild as HTMLElement | null)
    : element;
}

@Component({
  selector: 'app-pane-divider',
  standalone: true,
  imports: [IconComponent],
  changeDetection: ChangeDetectionStrategy.Default,
  host: { style: 'display:contents' },
  templateUrl: './pane-divider.component.html',
  styleUrl: './pane-divider.component.scss',
})
export class PaneDividerComponent {
  public readonly $side = input('results', { alias: 'side' });
  public readonly $open = input(false, { alias: 'open' });
  public readonly $always = input(false, { alias: 'always' });
  public readonly $minWidth = input(42, { alias: 'minWidth' });
  public readonly $maxWidth = input(560, { alias: 'maxWidth' });
  public readonly closed = output<void>();
  public readonly opened = output<void>();
  public readonly resized = output<number>();
  public readonly titles = PANE_DIVIDER_TITLES;
  public readonly $on = computed(() => this.$open() || this.$always());
  private _drag: any = null;
  private _host = inject(ElementRef);
  public toggle(): void {
    if (this.$open()) {
      this.closed.emit();
    } else {
      this.opened.emit();
    }
  }
  private _setWidth(element: HTMLElement, width: number) {
    element.style.flexBasis = width + 'px';
    element.style.width = width + 'px';
  }
  public down(event: PointerEvent): void {
    if (event.button !== 0) {
      return;
    }
    const button = event.currentTarget as HTMLElement;
    // the pane is the previous element sibling of the divider (host uses display:contents)
    const target =
      (button.previousElementSibling as HTMLElement | null) ||
      innerPane((this._host.nativeElement as HTMLElement).previousElementSibling as HTMLElement | null);
    if (!target) {
      return;
    }
    const parent = (this._host.nativeElement as HTMLElement).parentElement,
      zone = parent && parent.classList.contains('pane-zone') ? parent : null;
    const targetRect = target.getBoundingClientRect(),
      buttonRect = button.getBoundingClientRect();
    this._drag = {
      startX: event.clientX,
      moved: false,
      button,
      target,
      zone,
      startWidth: targetRect.width,
      startZoneWidth: zone ? zone.getBoundingClientRect().width : 0,
      sign: targetRect.left + targetRect.width / 2 > buttonRect.left + buttonRect.width / 2 ? 1 : -1,
      savedStyles: [target.style.cssText, zone ? zone.style.cssText : ''],
      width: targetRect.width,
      isArmed: false,
    };
    button.setPointerCapture(event.pointerId);
  }
  public move(event: PointerEvent): void {
    const drag = this._drag;
    if (!drag) {
      return;
    }
    const deltaX = (event.clientX - drag.startX) * drag.sign;
    if (!drag.moved) {
      if (Math.abs(deltaX) < 4) {
        return;
      }
      drag.moved = true;
      document.body.classList.add('pane-divider-dragging');
    }
    const width = Math.max(this.$minWidth(), Math.min(this.$maxWidth(), drag.startWidth - deltaX));
    drag.width = width;
    this._setWidth(drag.target, width);
    if (drag.zone) {
      this._setWidth(drag.zone, drag.startZoneWidth - (drag.startWidth - width));
    }
    const collapseWidth = this.$minWidth() + 110,
      isArmed = this.$open() ? width < collapseWidth : width >= collapseWidth;
    drag.button.classList.toggle('armed', isArmed);
    drag.isArmed = isArmed;
  }
  public up(): void {
    const drag = this._drag;
    this._drag = null;
    if (!drag) {
      return;
    }
    drag.button.classList.remove('armed');
    if (!drag.moved) {
      this.toggle();
      return;
    }
    const isOpen = this.$open(),
      keep = isOpen ? !drag.isArmed : drag.isArmed;
    if (!keep) {
      document.body.classList.remove('pane-divider-dragging');
    }
    drag.target.style.cssText = drag.savedStyles[0];
    if (drag.zone) {
      drag.zone.style.cssText = drag.savedStyles[1];
    }
    if (keep) {
      this.resized.emit(Math.round(drag.width));
      if (!isOpen) {
        this.toggle();
      }
      requestAnimationFrame(() => requestAnimationFrame(() => document.body.classList.remove('pane-divider-dragging')));
    } else if (isOpen) {
      this.toggle();
    }
  }
}
