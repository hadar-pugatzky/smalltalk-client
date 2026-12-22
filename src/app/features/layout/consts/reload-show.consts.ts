/** The moving logo is drawn at this size (px), its size in the middle of the screen; at home it is scaled down. */
export const RELOAD_SHOW_SIZE = 96;

/** The app icons: their size (px), the radius (px) of the circle they go round on, and the most that are shown. */
export const RELOAD_SHOW_APP_SIZE = 34;
export const RELOAD_SHOW_RADIUS = 118;
export const RELOAD_SHOW_MAX_APPS = 8;

/** How long (ms) each part of the show takes. */
export const RELOAD_SHOW_TIMING = {
  fade: 200,
  flyOut: 420,
  appear: 200,
  orbit: 220,
  fallIn: 320,
  fallStagger: 30,
  chew: 700,
  gulp: 260,
  flyHome: 420,
};

/** It waits in the middle at most this long (ms) for the page to load, then goes home anyway. */
export const RELOAD_SHOW_MAX_WAIT = 3000;

/** How often (ms) it checks whether the page has loaded while it waits. */
export const RELOAD_SHOW_CHECK_EVERY = 120;

export const RELOAD_SHOW_SPRING = 'cubic-bezier(.3,1.4,.5,1)';

/** Its home: the logo in the side nav. */
export const RELOAD_SHOW_HOME = '.navbar .brand svg';
