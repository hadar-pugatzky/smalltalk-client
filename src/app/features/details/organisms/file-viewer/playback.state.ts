import { signal } from '@angular/core';

/** playback clock shared by the audio + video stages (fake media: a rAF-driven timer) */
export class Playback {
  public readonly $t = signal(0);
  public readonly $on = signal(false);
  public readonly $rate = signal(1);
  private _raf = 0;
  constructor(public readonly total: number) {}
  private _run(): void {
    const clock = { last: performance.now() };
    const f = (now: number) => {
      const dt = (now - clock.last) / 1000;
      clock.last = now;
      const n = this.$t() + dt * this.$rate();
      if (n >= this.total) {
        this.$t.set(this.total);
        this.$on.set(false);
        return;
      }
      this.$t.set(n);
      this._raf = requestAnimationFrame(f);
    };
    this._raf = requestAnimationFrame(f);
  }
  public toggle = (): void => {
    if (this.$on()) {
      this.$on.set(false);
      cancelAnimationFrame(this._raf);
      return;
    }
    if (this.$t() >= this.total) {
      this.$t.set(0);
    }
    this.$on.set(true);
    this._run();
  };
  public cycle = (): void => this.$rate.update((r) => (r === 1 ? 1.5 : r === 1.5 ? 2 : 1));
  public seek = (f: number): void => this.$t.set(Math.max(0, Math.min(this.total, f * this.total)));
  public destroy(): void {
    cancelAnimationFrame(this._raf);
  }
}
