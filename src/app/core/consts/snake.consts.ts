import { SnakeCell, SnakeDirection } from '../types/snake.types';

export const SNAKE_COLUMNS = 22;
export const SNAKE_ROWS = 14;
export const SNAKE_CELL_PX = 22;
export const SNAKE_START_LENGTH = 3;

/** Time between moves at the start; each collected message takes `SNAKE_SPEEDUP_MS` off, down to `SNAKE_MIN_TICK_MS`. */
export const SNAKE_START_TICK_MS = 140;
export const SNAKE_MIN_TICK_MS = 70;
export const SNAKE_SPEEDUP_MS = 3;

/** Turns typed faster than the snake moves wait in line, up to this many. */
export const SNAKE_MAX_QUEUED_TURNS = 2;

/** localStorage key of the best score. */
export const SNAKE_BEST_KEY = 'smalltalk.snake.best';

/** Keys that steer, by `KeyboardEvent.code` (so WASD works on a Hebrew layout too). */
export const SNAKE_KEYS: Record<string, SnakeDirection> = {
  ArrowUp: 'up',
  ArrowDown: 'down',
  ArrowLeft: 'left',
  ArrowRight: 'right',
  KeyW: 'up',
  KeyS: 'down',
  KeyA: 'left',
  KeyD: 'right',
};

/** Keys that start a new game. */
export const SNAKE_START_KEYS = ['Space', 'Enter'];

export const SNAKE_STEPS: Record<SnakeDirection, SnakeCell> = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
};

export const SNAKE_OPPOSITES: Record<SnakeDirection, SnakeDirection> = {
  up: 'down',
  down: 'up',
  left: 'right',
  right: 'left',
};
