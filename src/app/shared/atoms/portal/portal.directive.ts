import { Directive, ElementRef, OnDestroy, OnInit, inject } from '@angular/core';
import { forgetPortalOrigin, rememberPortalOrigin } from './portal.util';

/** Atom · moves its host element to <body> (React's createPortal) so fixed popovers escape transformed ancestors. */
@Directive({ selector: '[appPortal]', standalone: true })
export class PortalDirective implements OnInit, OnDestroy {
  private _element = inject(ElementRef<HTMLElement>);
  public ngOnInit(): void {
    const element = this._element.nativeElement;
    rememberPortalOrigin(element, element.parentElement);
    document.body.appendChild(element);
  }
  public ngOnDestroy(): void {
    forgetPortalOrigin(this._element.nativeElement);
    this._element.nativeElement.remove();
  }
}
