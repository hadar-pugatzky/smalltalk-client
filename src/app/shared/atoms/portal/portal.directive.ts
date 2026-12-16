import { Directive, ElementRef, OnDestroy, OnInit, inject } from '@angular/core';

/** Atom · moves its host element to <body> (React's createPortal) so fixed popovers escape transformed ancestors. */
@Directive({ selector: '[appPortal]', standalone: true })
export class PortalDirective implements OnInit, OnDestroy {
  private _el = inject(ElementRef<HTMLElement>);
  public ngOnInit(): void {
    document.body.appendChild(this._el.nativeElement);
  }
  public ngOnDestroy(): void {
    this._el.nativeElement.remove();
  }
}
