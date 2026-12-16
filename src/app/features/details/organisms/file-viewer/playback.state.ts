import { signal } from '@angular/core';

/** playback clock shared by the audio + video stages (fake media: a rAF-driven timer) */
export class Playback {
  public readonly $time = signal(0);
  public readonly $on = signal(false);
  public readonly $rate = signal(1);
  private _animationFrame = 0;
  constructor(public readonly total: number) {}
  private _run(): void {
    const clock = { last: performance.now() };
    const frame = (now: number) => {
      const delta = (now - clock.last) / 1000;
      clock.last = now;
      const next = this.$time() + delta * this.$rate();
      if (next >= this.total) {
        this.$time.set(this.total);
        this.$on.set(false);
        return;
      }
      this.$time.set(next);
      this._animationFrame = requestAnimationFrame(frame);
    };
    this._animationFrame = requestAnimationFrame(frame);
  }
  public toggle = (): void => {
    if (this.$on()) {
      this.$on.set(false);
      cancelAnimationFrame(this._animationFrame);
      return;
    }
    if (this.$time() >= this.total) {
      this.$time.set(0);
    }
    this.$on.set(true);
    this._run();
  };
  public cycle = (): void => this.$rate.update((rate) => (rate === 1 ? 1.5 : rate === 1.5 ? 2 : 1));
  public seek = (fraction: number): void => this.$time.set(Math.max(0, Math.min(this.total, fraction * this.total)));
  public destroy(): void {
    cancelAnimationFrame(this._animationFrame);
  }
}
