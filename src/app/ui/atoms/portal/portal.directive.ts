import { Directive, ElementRef, OnDestroy, OnInit, inject } from '@angular/core';

/** Atom · moves its host element to <body> (React's createPortal) so fixed popovers escape transformed ancestors. */
@Directive({ selector: '[stPortal]', standalone: true })
export class PortalDirective implements OnInit, OnDestroy {
  private el = inject(ElementRef<HTMLElement>);
  ngOnInit(): void {
    document.body.appendChild(this.el.nativeElement);
  }
  ngOnDestroy(): void {
    this.el.nativeElement.remove();
  }
}
