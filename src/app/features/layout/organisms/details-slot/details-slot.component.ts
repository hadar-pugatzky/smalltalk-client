import { ChangeDetectionStrategy, Component, OnDestroy, effect, input, signal, untracked } from '@angular/core';

/** Template · animated slot for the details pane (mounts on open, unmounts after the close transition) */
@Component({
  selector: 'st-details-slot',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.Default,
  styles: [':host{display:contents}'],
  template: `@if (mounted()) {
    <div
      class="det-slot"
      [class.on]="on()"
      [class.wide]="wide()"
    >
      <ng-content />
    </div>
  }`,
})
export class DetailsSlotComponent implements OnDestroy {
  readonly open = input(false);
  readonly wide = input(false);
  readonly mounted = signal(false);
  readonly on = signal(false);
  private t: any = 0;
  private r1 = 0;
  private r2 = 0;
  constructor() {
    effect(() => {
      const open = this.open();
      untracked(() => {
        clearTimeout(this.t);
        cancelAnimationFrame(this.r1);
        cancelAnimationFrame(this.r2);
        if (open) {
          this.mounted.set(true);
          this.r1 = requestAnimationFrame(() => {
            this.r2 = requestAnimationFrame(() => this.on.set(true));
          });
        } else {
          this.on.set(false);
          this.t = setTimeout(() => this.mounted.set(false), 540);
        }
      });
    });
  }
  ngOnDestroy(): void {
    clearTimeout(this.t);
    cancelAnimationFrame(this.r1);
    cancelAnimationFrame(this.r2);
  }
}
