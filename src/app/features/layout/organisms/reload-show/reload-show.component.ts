import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  NgZone,
  afterNextRender,
  computed,
  inject,
  viewChild,
} from '@angular/core';
import { ReloadShowService } from '@core/services/reload-show.service';
import { AppsStore } from '@core/state/apps.store';
import { AppStackComponent } from '@shared/atoms/app-stack/app-stack.component';
import { LogoComponent } from '@shared/atoms/logo/logo.component';
import {
  RELOAD_SHOW_APP_SIZE,
  RELOAD_SHOW_CHECK_EVERY,
  RELOAD_SHOW_HOME,
  RELOAD_SHOW_MAX_APPS,
  RELOAD_SHOW_MAX_WAIT,
  RELOAD_SHOW_RADIUS,
  RELOAD_SHOW_SIZE,
  RELOAD_SHOW_SPRING,
  RELOAD_SHOW_TIMING,
} from '@features/layout/consts/reload-show.consts';
import { LogoSpot } from '@features/layout/types/logo-guide.types';

/** How faded the page is while the logo is in the middle. */
const BACKDROP_OPACITY = 0.6;

/**
 * Organism · after the tab is reloaded, the side nav's logo leaves its corner for the middle of the faded page, the user's apps
 * circle it and fall into it, and it chews until the page has loaded again (`ReloadShowService.$isLoaded`); then it gulps and
 * goes home while the page shows again. Also with no app chosen: the logo guide waits for it. Not on a first visit, not with
 * reduced motion.
 */
@Component({
  selector: 'app-reload-show',
  standalone: true,
  imports: [AppStackComponent, LogoComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './reload-show.component.scss',
  templateUrl: './reload-show.component.html',
})
export class ReloadShowComponent {
  public readonly service = inject(ReloadShowService);
  private readonly _appsStore = inject(AppsStore);
  private readonly _zone = inject(NgZone);
  private readonly _$backdrop = viewChild.required<ElementRef<HTMLElement>>('backdrop');
  private readonly _$ring = viewChild.required<ElementRef<HTMLElement>>('ring');
  private readonly _$mover = viewChild.required<ElementRef<HTMLElement>>('mover');
  private readonly _$squash = viewChild.required<ElementRef<HTMLElement>>('squash');

  public readonly size = RELOAD_SHOW_SIZE;
  public readonly appSize = RELOAD_SHOW_APP_SIZE;
  public readonly radius = RELOAD_SHOW_RADIUS;
  public readonly $appIds = computed(() => this._appsStore.applicationOrder().slice(0, RELOAD_SHOW_MAX_APPS));

  constructor() {
    afterNextRender(() => {
      if (this.service.$isPlaying() && document.querySelector(RELOAD_SHOW_HOME)) {
        this._zone.runOutsideAngular(() => void this._play());
      } else {
        this.service.$isPlaying.set(false);
      }
    });
  }

  /** An app's place on the circle, `distance` px from its center, upright. */
  public appTransform(index: number, distance: number): string {
    const angle = (360 / Math.max(1, this.$appIds().length)) * index;
    return `rotate(${angle}deg) translateY(${-distance}px) rotate(${-angle}deg)`;
  }

  private async _play(): Promise<void> {
    const { fade, flyOut, chew, gulp, flyHome } = RELOAD_SHOW_TIMING;
    const backdrop = this._$backdrop().nativeElement;
    const ring = this._$ring().nativeElement;
    const mover = this._$mover().nativeElement;
    const squash = this._$squash().nativeElement;
    const home = this._homeSpot();
    const middle: LogoSpot = { x: innerWidth / 2, y: innerHeight / 2, scale: 1 };

    mover.style.transform = this._transform(home);
    ring.style.transform = `translate(${middle.x}px, ${middle.y}px)`;
    await this._nextFrame();

    void this._animate(backdrop, [{ opacity: 0 }, { opacity: BACKDROP_OPACITY }], { duration: fade, fill: 'forwards' });
    await this._animate(mover, [{ transform: this._transform(home) }, { transform: this._transform(middle) }], {
      duration: flyOut,
      easing: 'cubic-bezier(.5,0,.3,1)',
      fill: 'forwards',
    });
    await this._circle();

    const chewing = squash.animate([{ transform: 'none' }, { transform: 'scale(1.06, .95)' }, { transform: 'none' }], {
      duration: chew,
      iterations: Infinity,
      easing: 'ease-in-out',
    });
    await this._whenLoaded();
    chewing.cancel();

    // the page comes back as the apps are swallowed
    void this._animate(backdrop, [{ opacity: BACKDROP_OPACITY }, { opacity: 0 }], {
      duration: gulp + flyHome,
      fill: 'forwards',
    });
    await this._animate(
      squash,
      [
        { transform: 'none' },
        { transform: 'scale(1.28)', offset: 0.45 },
        { transform: 'scale(.94, 1.05)', offset: 0.75 },
        { transform: 'none' },
      ],
      { duration: gulp, easing: 'ease-out' },
    );
    await this._animate(
      mover,
      [{ transform: this._transform(middle) }, { transform: this._transform(this._homeSpot()) }],
      {
        duration: flyHome,
        easing: RELOAD_SHOW_SPRING,
        fill: 'forwards',
      },
    );

    [backdrop, mover, squash, ring].forEach((element) =>
      element.getAnimations({ subtree: true }).forEach((animation) => animation.cancel()),
    );
    this._zone.run(() => this.service.$isPlaying.set(false));
  }

  /** the apps appear around the logo, go round once and fall into it one after the other */
  private async _circle(): Promise<void> {
    const { appear, orbit, fallIn, fallStagger } = RELOAD_SHOW_TIMING;
    const ring = this._$ring().nativeElement;
    const apps = Array.from(ring.querySelectorAll<HTMLElement>('.reload-show-app'));
    const spin = appear + orbit + fallIn + fallStagger * apps.length;
    const center = ring.style.transform;
    const turn = { duration: spin, easing: 'cubic-bezier(.45,0,.55,1)' };
    void this._animate(ring, [{ transform: `${center} rotate(0)` }, { transform: `${center} rotate(360deg)` }], turn);
    apps.forEach((app) => {
      const upright = app.firstElementChild as HTMLElement;
      void this._animate(upright, [{ transform: 'rotate(0)' }, { transform: 'rotate(-360deg)' }], turn);
    });
    await Promise.all(
      apps.map((app, index) => {
        const duration = appear + orbit + fallStagger * index + fallIn;
        const onCircle = this.appTransform(index, RELOAD_SHOW_RADIUS);
        const inside = `${this.appTransform(index, 0)} scale(.3)`;
        return this._animate(
          app,
          [
            {
              opacity: 0,
              transform: `${this.appTransform(index, RELOAD_SHOW_RADIUS * 1.5)} scale(.6)`,
              easing: 'ease-out',
            },
            { opacity: 1, transform: `${onCircle} scale(1)`, offset: appear / duration },
            {
              opacity: 1,
              transform: `${onCircle} scale(1)`,
              offset: (duration - fallIn) / duration,
              easing: 'ease-in',
            },
            { opacity: 1, transform: inside, offset: 0.96 },
            { opacity: 0, transform: inside },
          ],
          { duration, fill: 'forwards' },
        );
      }),
    );
  }

  /** resolves once the page has loaded, or after `RELOAD_SHOW_MAX_WAIT` */
  private _whenLoaded(): Promise<void> {
    const deadline = Date.now() + RELOAD_SHOW_MAX_WAIT;
    return new Promise<void>((resolve) => {
      const check = (): void => {
        if (this.service.$isLoaded() || Date.now() > deadline) {
          resolve();
          return;
        }
        setTimeout(check, RELOAD_SHOW_CHECK_EVERY);
      };
      check();
    });
  }

  private _animate(element: HTMLElement, frames: Keyframe[], options: KeyframeAnimationOptions): Promise<unknown> {
    return element.animate(frames, options).finished.catch(() => undefined);
  }

  private _nextFrame(): Promise<void> {
    return new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
  }

  private _homeSpot(): LogoSpot {
    const rect = document.querySelector(RELOAD_SHOW_HOME)?.getBoundingClientRect();
    return rect
      ? { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2, scale: rect.width / RELOAD_SHOW_SIZE }
      : { x: innerWidth - 40, y: 40, scale: 0.4 };
  }

  private _transform(spot: LogoSpot): string {
    const half = RELOAD_SHOW_SIZE / 2;
    return `translate(${spot.x - half}px, ${spot.y - half}px) scale(${spot.scale})`;
  }
}
