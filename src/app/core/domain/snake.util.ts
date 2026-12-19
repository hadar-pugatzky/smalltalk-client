import { SNAKE_OPPOSITES, SNAKE_START_LENGTH, SNAKE_STEPS } from '../consts/snake.consts';
import { SnakeCell, SnakeDirection, SnakeGame } from '../types/snake.types';

/** The rules of the offline Snake game, as pure functions: the component only keeps time and draws. */

function isSameCell(first: SnakeCell, second: SnakeCell): boolean {
  return first.x === second.x && first.y === second.y;
}

/** A random cell the snake is not on. */
export function randomFreeCell(snake: SnakeCell[], columns: number, rows: number): SnakeCell {
  const freeCells = Array.from({ length: columns * rows }, (_value, index) => ({
    x: index % columns,
    y: Math.floor(index / columns),
  })).filter((cell) => !snake.some((part) => isSameCell(part, cell)));
  return freeCells[Math.floor(Math.random() * freeCells.length)];
}

/** A new game: a short snake in the middle row, near the right edge, heading left (the app reads right to left). */
export function createSnakeGame(columns: number, rows: number): SnakeGame {
  const middleRow = Math.floor(rows / 2);
  const snake = Array.from({ length: SNAKE_START_LENGTH }, (_value, index) => ({
    x: columns - 1 - SNAKE_START_LENGTH + index,
    y: middleRow,
  }));
  return { snake, food: randomFreeCell(snake, columns, rows), direction: 'left', score: 0, isDead: false };
}

/** Whether the snake heading `current` may turn to `wanted` (never straight back into itself). */
export function canTurn(current: SnakeDirection, wanted: SnakeDirection): boolean {
  return wanted !== current && SNAKE_OPPOSITES[current] !== wanted;
}

/** One move. Eating the food grows the snake and places new food; hitting a wall or itself ends the game. */
export function stepSnake(game: SnakeGame, direction: SnakeDirection, columns: number, rows: number): SnakeGame {
  const step = SNAKE_STEPS[direction];
  const head = { x: game.snake[0].x + step.x, y: game.snake[0].y + step.y };
  const isEating = isSameCell(head, game.food);
  const body = isEating ? game.snake : game.snake.slice(0, -1);
  const isOutside = head.x < 0 || head.y < 0 || head.x >= columns || head.y >= rows;
  if (isOutside || body.some((part) => isSameCell(part, head))) {
    return { ...game, direction, isDead: true };
  }
  const snake = [head, ...body];
  return {
    snake,
    direction,
    isDead: false,
    score: game.score + (isEating ? 1 : 0),
    food: isEating ? randomFreeCell(snake, columns, rows) : game.food,
  };
}
