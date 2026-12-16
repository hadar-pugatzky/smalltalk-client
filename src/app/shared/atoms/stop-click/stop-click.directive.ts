import { Directive, HostListener } from '@angular/core';

/** Atom · stops a click from bubbling past the host (e.g. a panel inside a backdrop that closes on click). */
@Directive({ selector: '[appStopClick]', standalone: true })
export class StopClickDirective {
  @HostListener('click', ['$event'])
  public onClick(event: MouseEvent): void {
    event.stopPropagation();
  }
}
