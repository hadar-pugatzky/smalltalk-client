import { Directive, ElementRef, OnDestroy, OnInit, inject, input, output } from '@angular/core';
import { containsAcrossPortals } from '@shared/atoms/portal/portal.util';

/** Atom · emits `(appOutside)` on a mousedown outside the host (armed on the next tick, so the opening click doesn't close it). */
@Directive({ selector: '[appOutside]', standalone: true })
export class OutsideDirective implements OnInit, OnDestroy {
  public readonly appOutside = output<MouseEvent>();
  /** extra elements that count as "inside" (e.g. the anchor button that toggles the dropdown) */
  public readonly $outsideIgnore = input<(Element | null | undefined)[]>([], { alias: 'outsideIgnore' });
  private _element = inject(ElementRef<HTMLElement>);
  private _timer: any = 0;
  private _onMouseDown = (event: MouseEvent) => {
    const node = event.target as Node;
    if (containsAcrossPortals(this._element.nativeElement, node)) {
      return;
    }
    if (this.$outsideIgnore().some((element) => element && containsAcrossPortals(element, node))) {
      return;
    }
    this.appOutside.emit(event);
  };
  public ngOnInit(): void {
    this._timer = setTimeout(() => window.addEventListener('mousedown', this._onMouseDown), 0);
  }
  public ngOnDestroy(): void {
    clearTimeout(this._timer);
    window.removeEventListener('mousedown', this._onMouseDown);
  }
}
