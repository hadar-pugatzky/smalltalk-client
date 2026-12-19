/** The logo's center on the screen, and its size relative to `LOGO_GUIDE_SIZE`. */
export type LogoSpot = { x: number; y: number; scale: number };

/** Waiting inside one sequence: once a newer sequence starts, these never resolve and the older one stops there. */
export type LogoGuideClock = {
  wait: (duration: number) => Promise<void>;
  step: (animation: Promise<unknown>) => Promise<void>;
};

/** The speech bubble; `side` is the side of the logo it is on. */
export type LogoGuideSpeech = { text: string; side: 'left' | 'right'; top: number; offset: number };
