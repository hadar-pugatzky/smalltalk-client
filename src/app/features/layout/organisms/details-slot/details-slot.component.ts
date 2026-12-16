import { ChangeDetectionStrategy, Component, OnDestroy, effect, input, signal, untracked } from '@angular/core';

/** Template · animated slot for the details pane (mounts on open, unmounts after the close transition) */
@Component({
  selector: 'app-details-slot',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.Default,
  styleUrl: './details-slot.component.scss',
  templateUrl: './details-slot.component.html',
})
export class DetailsSlotComponent implements OnDestroy {
  public readonly $open = input(false, { alias: 'open' });
  public readonly $wide = input(false, { alias: 'wide' });
  public readonly $mounted = signal(false);
  public readonly $on = signal(false);
  private _timer: any = 0;
  private _firstFrame = 0;
  private _secondFrame = 0;
  constructor() {
    effect(() => {
      const isOpen = this.$open();
      untracked(() => {
        clearTimeout(this._timer);
        cancelAnimationFrame(this._firstFrame);
        cancelAnimationFrame(this._secondFrame);
        if (isOpen) {
          this.$mounted.set(true);
          this._firstFrame = requestAnimationFrame(() => {
            this._secondFrame = requestAnimationFrame(() => this.$on.set(true));
          });
        } else {
          this.$on.set(false);
          this._timer = setTimeout(() => this.$mounted.set(false), 540);
        }
      });
    });
  }
  public ngOnDestroy(): void {
    clearTimeout(this._timer);
    cancelAnimationFrame(this._firstFrame);
    cancelAnimationFrame(this._secondFrame);
  }
}
