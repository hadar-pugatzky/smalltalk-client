import { Directive, ElementRef, OnDestroy, OnInit, inject, input, output } from '@angular/core';

/** Atom · emits `(stOutside)` on a mousedown outside the host (armed on the next tick, so the opening click doesn't close it). */
@Directive({ selector: '[stOutside]', standalone: true })
export class OutsideDirective implements OnInit, OnDestroy {
  readonly stOutside = output<MouseEvent>();
  /** extra elements that count as "inside" (e.g. the anchor button that toggles the dropdown) */
  readonly outsideIgnore = input<(Element | null | undefined)[]>([]);
  private el = inject(ElementRef<HTMLElement>);
  private t: any = 0;
  private h = (e: MouseEvent) => {
    const t = e.target as Node;
    if (this.el.nativeElement.contains(t)) return;
    if (this.outsideIgnore().some((x) => x && x.contains(t))) return;
    this.stOutside.emit(e);
  };
  ngOnInit(): void {
    this.t = setTimeout(() => window.addEventListener('mousedown', this.h), 0);
  }
  ngOnDestroy(): void {
    clearTimeout(this.t);
    window.removeEventListener('mousedown', this.h);
  }
}
