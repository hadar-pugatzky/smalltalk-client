/** The lines the logo says on a double-click, in turn. */
export const LOGO_LINES = [
  'היי! 👋',
  'מה קורה?',
  'small talk? 😄',
  'אני שומר על כל ההודעות שלך 🫡',
  'עוד פעם? 😅',
  'דאבל קליק = דאבל וי ✔✔',
];

/** How long a click on the logo waits for a second click before it resets the view (so a double-click doesn't reset). */
export const LOGO_DOUBLE_CLICK_MS = 250;

/** How long the logo "types" before the line shows. */
export const LOGO_TYPING_MS = 1100;

/** How long the line stays. */
export const LOGO_TALKING_MS = 2000;

/** How long the bubble takes to fade out (matches the leave animation in the logo-speech styles). */
export const LOGO_LEAVING_MS = 300;

/** How long the app waits with no mouse, key or scroll before it falls asleep. */
export const APP_SLEEP_IDLE_MS = 120000;

/** For trying it out: a number of seconds here in localStorage replaces `APP_SLEEP_IDLE_MS`. */
export const APP_SLEEP_IDLE_STORAGE_KEY = 'st.sleepAfterSeconds';

/** Waking takes a shake: this many left-right turns of the mouse within `APP_WAKE_SHAKE_WINDOW_MS`, each move more than `APP_WAKE_SHAKE_MIN_MOVE` px. */
export const APP_WAKE_SHAKE_TURNS = 6;

export const APP_WAKE_SHAKE_WINDOW_MS = 1000;

export const APP_WAKE_SHAKE_MIN_MOVE = 3;

/** How long waking up lasts: the lights flicker on and the logo says its line (matches the wake animations). */
export const APP_WAKING_MS = 2200;

/** The input that counts as activity: it puts off sleep. Asleep, only a mouse shake or a key wakes the app. */
export const APP_ACTIVITY_EVENTS = ['mousemove', 'pointerdown', 'keydown', 'wheel', 'touchstart', 'scroll'];

/** The sleeping logo's size in px; it flies from its place in the side nav and back, scaled from this. */
export const APP_SLEEPER_SIZE = 96;
