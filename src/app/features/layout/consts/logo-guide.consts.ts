/** The moving logo is drawn at this size (px) and scaled down. */
export const LOGO_GUIDE_SIZE = 100;

/** Its scale while it peeks out from under the top bar. */
export const LOGO_PEEK_SCALE = 0.78;

/** How far its center is below the top bar while it peeks, and how far up it goes to hide behind the bar. */
export const LOGO_PEEK_DROP = 16;
export const LOGO_HIDE_RISE = 62;

/** Space (px) between the logo's center and its speech bubble, and the room the bubble needs to fit on the left. */
export const LOGO_SPEECH_GAP = 50;
export const LOGO_SPEECH_ROOM = 300;

/** The distance (px) from the logo's center to the open app list. */
export const LOGO_LIST_GAP = 56;

export const LOGO_SPRING = 'cubic-bezier(.3,1.5,.5,1)';

/** The elements the guide moves between. */
export const LOGO_GUIDE_ANCHORS = {
  home: '.navbar .brand svg',
  bar: '.top-bar',
  picker: '.top-bar .app-picker-trigger',
  list: '.dropdown-apps',
};
