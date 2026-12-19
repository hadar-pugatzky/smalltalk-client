export type SnakeDirection = 'up' | 'down' | 'left' | 'right';

/** One square of the board, counted from the top-left. */
export type SnakeCell = { x: number; y: number };

export type SnakeStatus = 'ready' | 'playing' | 'over';

/** The whole game at one moment. `snake[0]` is the head; `food` is the message to collect. */
export type SnakeGame = {
  snake: SnakeCell[];
  food: SnakeCell;
  direction: SnakeDirection;
  score: number;
  isDead: boolean;
};
