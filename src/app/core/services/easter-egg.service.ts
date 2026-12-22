import { Injectable, NgZone, inject, signal } from '@angular/core';
import {
  APP_ACTIVITY_EVENTS,
  APP_SLEEP_IDLE_MS,
  APP_SLEEP_IDLE_STORAGE_KEY,
  APP_WAKE_SHAKE_MIN_MOVE,
  APP_WAKE_SHAKE_TURNS,
  APP_WAKE_SHAKE_WINDOW_MS,
  APP_WAKING_MS,
  LOGO_LEAVING_MS,
  LOGO_LINES,
  LOGO_TALKING_MS,
  LOGO_TYPING_MS,
} from '../consts/easter-egg.consts';
import { AppSleepPhase, LogoSpeech } from '../types/easter-egg.types';

/**
 * The app's easter eggs. A double-click on the logo makes it "type" for a moment and say a line. Two minutes with no input put
 * the app to sleep (`features/easter-eggs/organisms/app-sleep`), and a shake of the mouse wakes it. The offline Snake game
 * (`features/easter-eggs/organisms/snake-game`) keeps its rules in `core/domain/snake.util.ts`.
 */
@Injectable({ providedIn: 'root' })
export class EasterEggService {
  private readonly _zone = inject(NgZone);
  public readonly $logoSpeech = signal<LogoSpeech | null>(null);
  public readonly $sleepPhase = signal<AppSleepPhase>('awake');
  private _lineIndex = -1;
  private _idleTimer: ReturnType<typeof setTimeout> | undefined;
  private _wakingTimer: ReturnType<typeof setTimeout> | undefined;
  private _lastActivityAt = Date.now();
  /** 2 minutes, or the seconds set in localStorage to try it out */
  private readonly _idleMs = Number(localStorage.getItem(APP_SLEEP_IDLE_STORAGE_KEY)) * 1000 || APP_SLEEP_IDLE_MS;
  private _shakeTurns: number[] = [];
  private _shakeDirection = 0;
  private readonly _onActivity = (event: Event): void => this._activity(event);
  private readonly _onReturn = (): void => this._checkIdle();

  /** The logo "types", says the next line, then the bubble fades out. A double-click while it talks is ignored. */
  public logoTalk(): void {
    if (this.$logoSpeech()) {
      return;
    }
    this._lineIndex = (this._lineIndex + 1) % LOGO_LINES.length;
    const text = LOGO_LINES[this._lineIndex];
    this.$logoSpeech.set({ text, phase: 'typing' });
    setTimeout(() => this.$logoSpeech.set({ text, phase: 'talking' }), LOGO_TYPING_MS);
    setTimeout(() => this.$logoSpeech.set({ text, phase: 'leaving' }), LOGO_TYPING_MS + LOGO_TALKING_MS);
    setTimeout(() => this.$logoSpeech.set(null), LOGO_TYPING_MS + LOGO_TALKING_MS + LOGO_LEAVING_MS);
  }

  /**
   * Starts counting idle time. The listeners and timers run outside Angular: a mouse move must not run change detection.
   * Returns the function that stops it.
   */
  public watchIdle(): () => void {
    this._zone.runOutsideAngular(() => {
      APP_ACTIVITY_EVENTS.forEach((type) =>
        document.addEventListener(type, this._onActivity, { capture: true, passive: true }),
      );
      document.addEventListener('visibilitychange', this._onReturn);
      window.addEventListener('focus', this._onReturn);
      this._restartIdleTimer();
    });
    return () => {
      APP_ACTIVITY_EVENTS.forEach((type) => document.removeEventListener(type, this._onActivity, { capture: true }));
      document.removeEventListener('visibilitychange', this._onReturn);
      window.removeEventListener('focus', this._onReturn);
      clearTimeout(this._idleTimer);
      clearTimeout(this._wakingTimer);
      this.$sleepPhase.set('awake');
    };
  }

  /** The lights go down and the logo dozes off. */
  public fallAsleep(): void {
    if (this.$sleepPhase() === 'asleep') {
      return;
    }
    clearTimeout(this._wakingTimer);
    this._shakeTurns = [];
    this._zone.run(() => this.$sleepPhase.set('asleep'));
  }

  /**
   * Only input while the window has focus counts: in another app (dragging folders in Finder, say) the mouse still sends moves
   * over the Chrome window, and they must not put sleep off. Asleep, coming back (a click into the window, a move) leaves it
   * sleeping: it takes a shake of the mouse, a key or a click on the logo (`wakeUp`) to wake it.
   */
  private _activity(event: Event): void {
    if (!document.hasFocus()) {
      return;
    }
    if (this.$sleepPhase() === 'asleep') {
      if (event.type === 'keydown' || (event instanceof MouseEvent && this._isShake(event))) {
        this._wake();
      }
      return;
    }
    this._restartIdleTimer();
  }

  /** A click on the sleeping logo wakes it, like a shake. */
  public wakeUp(): void {
    if (this.$sleepPhase() === 'asleep') {
      this._wake();
    }
  }

  private _wake(): void {
    this._zone.run(() => this.$sleepPhase.set('waking'));
    this._wakingTimer = setTimeout(() => this._zone.run(() => this.$sleepPhase.set('awake')), APP_WAKING_MS);
    this._restartIdleTimer();
  }

  /** Counts the times the mouse turns left-right; enough turns within a second make a shake. */
  private _isShake(event: MouseEvent): boolean {
    if (event.type !== 'mousemove' || Math.abs(event.movementX) <= APP_WAKE_SHAKE_MIN_MOVE) {
      return false;
    }
    const now = Date.now();
    const direction = Math.sign(event.movementX);
    if (this._shakeDirection && direction !== this._shakeDirection) {
      this._shakeTurns.push(now);
    }
    this._shakeDirection = direction;
    this._shakeTurns = this._shakeTurns.filter((time) => now - time <= APP_WAKE_SHAKE_WINDOW_MS);
    return this._shakeTurns.length >= APP_WAKE_SHAKE_TURNS;
  }

  private _restartIdleTimer(): void {
    this._lastActivityAt = Date.now();
    clearTimeout(this._idleTimer);
    this._idleTimer = setTimeout(() => this._checkIdle(), this._idleMs);
  }

  /**
   * Falls asleep once the idle time is up, counted from the last input, not from when the timer was set: Chrome runs timers late
   * in a background tab, so this also runs when the tab or the window comes back.
   */
  private _checkIdle(): void {
    const remaining = this._idleMs - (Date.now() - this._lastActivityAt);
    if (remaining <= 0) {
      this.fallAsleep();
      return;
    }
    clearTimeout(this._idleTimer);
    this._idleTimer = setTimeout(() => this._checkIdle(), remaining);
  }
}
