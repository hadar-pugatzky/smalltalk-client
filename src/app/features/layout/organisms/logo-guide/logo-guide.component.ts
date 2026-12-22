import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  NgZone,
  OnDestroy,
  afterNextRender,
  computed,
  effect,
  inject,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { APP_NONE } from '@core/consts/apps.consts';
import { LogoGuideService } from '@core/services/logo-guide.service';
import { ReloadShowService } from '@core/services/reload-show.service';
import { AppStore } from '@core/state/app.store';
import { LogoComponent } from '@shared/atoms/logo/logo.component';
import { LogoFace } from '@shared/types/logo.types';
import {
  LOGO_GUIDE_ANCHORS,
  LOGO_GUIDE_SIZE,
  LOGO_HIDE_RISE,
  LOGO_HIDING_PLACES,
  LOGO_LIST_GAP,
  LOGO_PEEK_DROP,
  LOGO_PEEK_SCALE,
  LOGO_SILENT_PEEKS,
  LOGO_SPEECH_GAP,
  LOGO_SPEECH_ROOM,
  LOGO_SPRING,
  LOGO_TURN_LENGTH,
} from '@features/layout/consts/logo-guide.consts';
import { LOGO_GUIDE_LABELS } from '@features/layout/mapping/logo-guide.label-map';
import { LogoGuideClock, LogoGuideSpeech, LogoSpot } from '@features/layout/types/logo-guide.types';

/**
 * Organism · shows that everything starts with an app. While none is chosen the side nav's logo opens its eyes, rolls along the
 * top bar, peeks out from under it and stops below the app picker; once an app is chosen it rolls back home. An action that needs
 * an app makes it peek out where that happened (`LogoGuideService.nudge`).
 */
@Component({
  selector: 'app-logo-guide',
  standalone: true,
  imports: [LogoComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './logo-guide.component.scss',
  templateUrl: './logo-guide.component.html',
})
export class LogoGuideComponent implements OnDestroy {
  public readonly guide = inject(LogoGuideService);
  private readonly _store = inject(AppStore);
  private readonly _reloadShow = inject(ReloadShowService);
  private readonly _zone = inject(NgZone);
  private readonly _$mover = viewChild.required<ElementRef<HTMLElement>>('mover');
  private readonly _$squash = viewChild.required<ElementRef<HTMLElement>>('squash');
  private readonly _$roller = viewChild.required<ElementRef<HTMLElement>>('roller');

  public readonly size = LOGO_GUIDE_SIZE;
  public readonly $face = signal<LogoFace>('letter');
  public readonly $speech = signal<LogoGuideSpeech | null>(null);
  /** behind the top bar, upside down */
  public readonly $isUnder = signal(false);

  private readonly _$page = computed(() => this._store.$state().page || 'chats');
  private readonly _$isAppMissing = computed(() => this._store.$state().appId === APP_NONE.id);
  /** search results need no app scope, so there the logo stays home; after a reload it waits for the reload show to end */
  private readonly _$isNeeded = computed(
    () =>
      this._$isAppMissing() &&
      this._$page() === 'chats' &&
      !this._store.$complexSearchOn() &&
      !this._reloadShow.$isPlaying(),
  );

  private readonly _isCalm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  private _spot: LogoSpot = { x: 0, y: 0, scale: 0 };
  /** every sequence gets a number; starting a new one stops the older one at its next step */
  private _run = 0;
  private _nudgeRun = -1;
  private _isWaiting = false;
  private _isWatching = false;
  /** the rolling entrance plays once for every time the app is cleared */
  private _isEntranceDone = false;

  private readonly _onMouseMove = (event: MouseEvent): void => {
    if (this._isWatching) {
      this._look(event.clientX, event.clientY);
    }
  };
  private readonly _onResize = (): void => {
    if (this._isWaiting) {
      this._put(this._waitingSpot());
      this._say(LOGO_GUIDE_LABELS.invite);
    }
  };

  constructor() {
    const $isReady = signal(false);
    afterNextRender(() => $isReady.set(true));
    effect(() => {
      const isNeeded = this._$isNeeded();
      if ($isReady()) {
        untracked(() => (isNeeded ? this._enter() : this._leave()));
      }
    });
    effect(() => {
      const nudge = this.guide.$nudge();
      if (nudge) {
        untracked(() => this._react(nudge.clientX));
      }
    });
    effect(() => {
      this.guide.$isPickerOpen();
      untracked(() => this._makeRoom());
    });
    this._zone.runOutsideAngular(() => {
      document.addEventListener('mousemove', this._onMouseMove);
      window.addEventListener('resize', this._onResize);
    });
  }

  public ngOnDestroy(): void {
    this._run++;
    document.removeEventListener('mousemove', this._onMouseMove);
    window.removeEventListener('resize', this._onResize);
  }

  /* ---- the story ---- */

  private _enter(): void {
    this._play(async (clock) => {
      await clock.wait(this._isEntranceDone ? 300 : 700);
      if (!this._isEntranceDone && !this._isCalm) {
        await this._rollOut(clock);
      }
      this._isEntranceDone = true;
      await this._peekOut(clock, this._waitingSpot().x);
      await this._stay(clock);
    });
  }

  /** wakes up, rolls along the bar, disappears and peeks out silently in a few places */
  private async _rollOut(clock: LogoGuideClock): Promise<void> {
    const { wait, step } = clock;
    const bar = this._rect('bar');
    if (!bar) {
      return;
    }
    this._standAtHome();
    this.$face.set('open');
    void this._squish();
    await wait(450);
    this._aim(1, 0);
    await wait(300);
    this._lookAtPicker();
    await wait(400);
    await step(this._rollTo({ ...this._spot, x: bar.left + bar.width / 2 }, 1300));
    this.guide.$isCalling.set(true);
    await this._vanish(clock);
    const places = [...LOGO_HIDING_PLACES].sort(() => Math.random() - 0.5).slice(0, LOGO_SILENT_PEEKS);
    await places.reduce(
      (previous, place) => previous.then(() => this._peekAround(clock, bar.left + bar.width * place)),
      Promise.resolve(),
    );
  }

  private async _peekAround(clock: LogoGuideClock, x: number): Promise<void> {
    await clock.wait(200);
    await this._peekOut(clock, x);
    this._aim(1, 0);
    await clock.wait(250);
    this._aim(-1, 0);
    await clock.wait(250);
    this._lookAtPicker();
    await clock.wait(400);
    await this._vanish(clock);
  }

  /** the last stop: under the app picker, or beside its list while that is open */
  private async _stay(clock: LogoGuideClock): Promise<void> {
    this._isWaiting = true;
    this.guide.$isCalling.set(true);
    this._lookAtPicker();
    this._say(LOGO_GUIDE_LABELS.invite);
    await clock.wait(1200);
    this._isWatching = true;
  }

  /** the app list opens right where the logo waits: it steps aside, and comes back when the list closes */
  private _makeRoom(): void {
    if (!this._isWaiting) {
      return;
    }
    this._play(async (clock) => {
      this._isWaiting = true;
      this.$speech.set(null);
      await clock.wait(0);
      await clock.step(this._move(this._waitingSpot(), 260, LOGO_SPRING));
      await this._stay(clock);
    });
  }

  private _react(clientX: number): void {
    const bar = this._rect('bar');
    if (!bar || !this._$isAppMissing()) {
      return;
    }
    // more clicks or typing during the reaction only shake the picker
    if (this._nudgeRun === this._run) {
      this._shakePicker();
      return;
    }
    this._play(async (clock) => {
      this._nudgeRun = this._run;
      this._isEntranceDone = true;
      this.$speech.set(null);
      if (!this.guide.$isAway()) {
        this._standAtHome();
      }
      this.$face.set('open');
      this.guide.$isCalling.set(true);
      await this._vanish(clock);
      await this._peekOut(clock, Math.min(bar.right - 50, Math.max(bar.left + 50, clientX)));
      this._lookAtPicker();
      this._say(LOGO_GUIDE_LABELS.nudge);
      this._shakePicker();
      await clock.wait(2000);
      this.$speech.set(null);
      this._nudgeRun = -1;
      if (!this._$isNeeded()) {
        await this._comeHome(clock);
        return;
      }
      await this._vanish(clock);
      await this._peekOut(clock, this._waitingSpot().x);
      await this._stay(clock);
    });
  }

  private _leave(): void {
    if (!this._$isAppMissing()) {
      this._isEntranceDone = false;
    }
    const isBarGone = this._$page() === 'profile' || this._$page() === 'alerts';
    this._play(async (clock) => {
      this.$speech.set(null);
      if (isBarGone || !this.guide.$isAway()) {
        this._finish();
        return;
      }
      this.guide.$isCalling.set(false);
      await this._comeHome(clock);
    });
  }

  /** climbs back onto the bar from wherever it is and rolls into its corner */
  private async _comeHome(clock: LogoGuideClock): Promise<void> {
    const home = this._homeSpot();
    if (this.$isUnder()) {
      this.$face.set('closed');
      await clock.wait(300);
      await this._vanish(clock);
      this._turnUp();
      this._put({ x: this._spot.x, y: home.y, scale: 0 });
      this.$face.set('open');
      this._aim(1, 0);
    }
    await clock.step(this._move({ x: this._spot.x, y: home.y, scale: home.scale }, 220, LOGO_SPRING));
    await clock.step(this._rollTo(home, Math.min(1500, 450 + Math.abs(home.x - this._spot.x) * 1.1)));
    this._finish();
  }

  private _finish(): void {
    this._turnUp();
    this.$face.set('letter');
    this.$speech.set(null);
    this.guide.$isCalling.set(false);
    this.guide.$isAway.set(false);
  }

  /* ---- moves ---- */

  private _play(sequence: (clock: LogoGuideClock) => Promise<void>): void {
    const mover = this._$mover().nativeElement;
    if (this.guide.$isAway()) {
      // carry on from where it is now, also in the middle of a move
      this._spot = this._spotOf(mover.getBoundingClientRect());
    }
    const run = ++this._run;
    this._isWaiting = false;
    this._isWatching = false;
    [mover, this._$squash().nativeElement, this._$roller().nativeElement].forEach((layer) =>
      layer.getAnimations().forEach((animation) => animation.cancel()),
    );
    this._put(this._spot);
    const step = (animation: Promise<unknown>): Promise<void> =>
      animation.then(() => (run === this._run ? undefined : new Promise<void>(() => undefined)));
    const wait = (duration: number): Promise<void> =>
      step(new Promise<void>((resolve) => setTimeout(resolve, duration)));
    this._zone.runOutsideAngular(() => void sequence({ step, wait }));
  }

  private _standAtHome(): void {
    this._turnUp();
    this._put(this._homeSpot());
    this.guide.$isAway.set(true);
  }

  private _turnUp(): void {
    this.$isUnder.set(false);
    this._$roller().nativeElement.style.transform = '';
  }

  private _peekOut(clock: LogoGuideClock, x: number): Promise<void> {
    const spot = this._peekSpot(x);
    this.$isUnder.set(true);
    this.$face.set('open');
    this._$roller().nativeElement.style.transform = 'rotate(180deg)';
    this._put({ ...spot, y: spot.y - LOGO_HIDE_RISE });
    this.guide.$isAway.set(true);
    return clock.step(this._move(spot, 280, LOGO_SPRING));
  }

  /** from under the bar it slips back up; from the bar it shrinks away */
  private _vanish(clock: LogoGuideClock): Promise<void> {
    const peek = this._peekSpot(this._spot.x);
    const spot = this.$isUnder() ? { ...peek, y: peek.y - LOGO_HIDE_RISE } : { ...this._spot, scale: 0 };
    return clock.step(this._move(spot, 190, 'ease-in'));
  }

  private _put(spot: LogoSpot): void {
    this._spot = spot;
    this._$mover().nativeElement.style.transform = this._transform(spot);
  }

  private _move(spot: LogoSpot, duration: number, easing: string): Promise<unknown> {
    const from = this._spot;
    this._put(spot);
    return this._animate(
      this._$mover().nativeElement,
      [{ transform: this._transform(from) }, { transform: this._transform(spot) }],
      { duration, easing },
    );
  }

  private _rollTo(spot: LogoSpot, duration: number): Promise<unknown> {
    const distance = spot.x - this._spot.x;
    const turns = Math.sign(distance) * Math.max(1, Math.round(Math.abs(distance) / LOGO_TURN_LENGTH));
    this._passLetters(this._spot.x, spot.x, duration);
    void this._animate(
      this._$roller().nativeElement,
      [{ transform: 'rotate(0)' }, { transform: `rotate(${turns * 360}deg)` }],
      { duration, easing: 'linear' },
    );
    return this._move(spot, duration, 'linear');
  }

  /** the letters of the wordmark duck while the logo rolls over them */
  private _passLetters(fromX: number, toX: number, duration: number): void {
    document.querySelectorAll<HTMLElement>(LOGO_GUIDE_ANCHORS.letters).forEach((letter) => {
      const progress = (this._spotOf(letter.getBoundingClientRect()).x - fromX) / (toX - fromX);
      if (progress > 0 && progress < 1) {
        void this._animate(
          letter,
          [
            { transform: 'none' },
            { transform: 'translateY(6px) scale(1.15, .25)', offset: 0.35 },
            { transform: 'translateY(-4px) scale(.95, 1.1)', offset: 0.75 },
            { transform: 'none' },
          ],
          { duration: 360, delay: Math.max(0, progress * duration - 70), easing: 'ease-out' },
        );
      }
    });
  }

  private _squish(): Promise<unknown> {
    return this._animate(
      this._$squash().nativeElement,
      [
        { transform: 'none' },
        { transform: 'scale(1.16, .8)' },
        { transform: 'scale(.93, 1.08)' },
        { transform: 'none' },
      ],
      { duration: 300 },
    );
  }

  private _shakePicker(): void {
    const picker = document.querySelector<HTMLElement>(LOGO_GUIDE_ANCHORS.picker);
    if (picker) {
      void this._animate(
        picker,
        [0, -5, 5, -3, 0].map((x) => ({ transform: `translateX(${x}px)` })),
        { duration: 350 },
      );
    }
  }

  private _animate(element: HTMLElement, frames: Keyframe[], options: KeyframeAnimationOptions): Promise<unknown> {
    const timing = this._isCalm ? { duration: 1 } : options;
    return element.animate(frames, timing).finished.catch(() => undefined);
  }

  /* ---- eyes and speech ---- */

  private _look(clientX: number, clientY: number): void {
    const deltaX = clientX - this._spot.x;
    const deltaY = clientY - this._spot.y;
    const distance = Math.hypot(deltaX, deltaY) || 1;
    const side = this.$isUnder() ? -1 : 1;
    this._aim((side * deltaX) / distance, (side * deltaY * 1.3) / distance);
  }

  private _lookAtPicker(): void {
    const picker = this._rect('picker');
    if (picker) {
      this._look(picker.left + picker.width / 2, picker.top + picker.height / 2);
    }
  }

  private _aim(x: number, y: number): void {
    const { style } = this._$mover().nativeElement;
    style.setProperty('--pupil-x', String(x));
    style.setProperty('--pupil-y', String(y));
  }

  private _say(text: string): void {
    if (this.guide.$isPickerOpen()) {
      this.$speech.set(null);
      return;
    }
    const { x, y } = this._spot;
    const isRoomOnLeft = x > LOGO_SPEECH_ROOM;
    this.$speech.set({
      text,
      side: isRoomOnLeft ? 'left' : 'right',
      top: y - 10,
      offset: (isRoomOnLeft ? window.innerWidth - x : x) + LOGO_SPEECH_GAP,
    });
  }

  /* ---- places ---- */

  private _rect(anchor: keyof typeof LOGO_GUIDE_ANCHORS): DOMRect | undefined {
    return document.querySelector(LOGO_GUIDE_ANCHORS[anchor])?.getBoundingClientRect();
  }

  private _spotOf(rect: DOMRect): LogoSpot {
    return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2, scale: rect.width / LOGO_GUIDE_SIZE };
  }

  private _homeSpot(): LogoSpot {
    const home = this._rect('home');
    return home ? this._spotOf(home) : this._spot;
  }

  private _peekSpot(x: number): LogoSpot {
    return { x, y: (this._rect('bar')?.bottom ?? 0) + LOGO_PEEK_DROP, scale: LOGO_PEEK_SCALE };
  }

  private _waitingSpot(): LogoSpot {
    const list = this.guide.$isPickerOpen() ? this._rect('list') : undefined;
    const picker = this._rect('picker');
    return this._peekSpot(list ? list.left - LOGO_LIST_GAP : picker ? this._spotOf(picker).x : this._spot.x);
  }

  private _transform({ x, y, scale }: LogoSpot): string {
    return `translate(${x - LOGO_GUIDE_SIZE / 2}px, ${y - LOGO_GUIDE_SIZE / 2}px) scale(${scale})`;
  }
}
