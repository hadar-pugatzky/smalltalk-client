import { signal } from '@angular/core';

/** playback clock shared by the audio + video stages (fake media: a rAF-driven timer) */
export class Playback {
  readonly t = signal(0);
  readonly on = signal(false);
  readonly rate = signal(1);
  private raf = 0;
  constructor(readonly total: number) {}
  private run(): void {
    let last = performance.now();
    const f = (now: number) => {
      const dt = (now - last) / 1000;
      last = now;
      const n = this.t() + dt * this.rate();
      if (n >= this.total) {
        this.t.set(this.total);
        this.on.set(false);
        return;
      }
      this.t.set(n);
      this.raf = requestAnimationFrame(f);
    };
    this.raf = requestAnimationFrame(f);
  }
  toggle = (): void => {
    if (this.on()) {
      this.on.set(false);
      cancelAnimationFrame(this.raf);
      return;
    }
    if (this.t() >= this.total) this.t.set(0);
    this.on.set(true);
    this.run();
  };
  cycle = (): void => this.rate.update((r) => (r === 1 ? 1.5 : r === 1.5 ? 2 : 1));
  seek = (f: number): void => this.t.set(Math.max(0, Math.min(this.total, f * this.total)));
  destroy(): void {
    cancelAnimationFrame(this.raf);
  }
}
