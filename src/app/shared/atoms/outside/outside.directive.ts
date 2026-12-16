import { Directive, ElementRef, OnDestroy, OnInit, inject, input, output } from '@angular/core';

/** Atom · emits `(appOutside)` on a mousedown outside the host (armed on the next tick, so the opening click doesn't close it). */
@Directive({ selector: '[appOutside]', standalone: true })
export class OutsideDirective implements OnInit, OnDestroy {
  public readonly appOutside = output<MouseEvent>();
  /** extra elements that count as "inside" (e.g. the anchor button that toggles the dropdown) */
  public readonly $outsideIgnore = input<(Element | null | undefined)[]>([], { alias: 'outsideIgnore' });
  private _el = inject(ElementRef<HTMLElement>);
  private _t: any = 0;
  private _h = (e: MouseEvent) => {
    const t = e.target as Node;
    if (this._el.nativeElement.contains(t)) {
      return;
    }
    if (this.$outsideIgnore().some((x) => x && x.contains(t))) {
      return;
    }
    this.appOutside.emit(e);
  };
  public ngOnInit(): void {
    this._t = setTimeout(() => window.addEventListener('mousedown', this._h), 0);
  }
  public ngOnDestroy(): void {
    clearTimeout(this._t);
    window.removeEventListener('mousedown', this._h);
  }
}
