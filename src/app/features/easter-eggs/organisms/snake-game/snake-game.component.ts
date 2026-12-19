import { ChangeDetectionStrategy, Component, HostListener, OnDestroy, signal } from '@angular/core';
import {
  SNAKE_BEST_KEY,
  SNAKE_CELL_PX,
  SNAKE_COLUMNS,
  SNAKE_KEYS,
  SNAKE_MAX_QUEUED_TURNS,
  SNAKE_MIN_TICK_MS,
  SNAKE_ROWS,
  SNAKE_SPEEDUP_MS,
  SNAKE_START_KEYS,
  SNAKE_START_TICK_MS,
} from '@core/consts/snake.consts';
import { canTurn, createSnakeGame, stepSnake } from '@core/domain/snake.util';
import { SnakeDirection, SnakeGame, SnakeStatus } from '@core/types/snake.types';
import { SNAKE_LABELS } from '@features/easter-eggs/mapping/easter-eggs.label-map';

/** Organism · Snake, shown while the server is down: collect messages, don't hit the walls or yourself. Rules live in `snake.util.ts`. */
@Component({
  selector: 'app-snake-game',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './snake-game.component.scss',
  templateUrl: './snake-game.component.html',
})
export class SnakeGameComponent implements OnDestroy {
  public readonly labels = SNAKE_LABELS;
  public readonly cellSize = SNAKE_CELL_PX;
  public readonly boardWidth = SNAKE_COLUMNS * SNAKE_CELL_PX;
  public readonly boardHeight = SNAKE_ROWS * SNAKE_CELL_PX;
  public readonly $game = signal<SnakeGame>(createSnakeGame(SNAKE_COLUMNS, SNAKE_ROWS));
  public readonly $status = signal<SnakeStatus>('ready');
  public readonly $best = signal<number>(Number(localStorage.getItem(SNAKE_BEST_KEY)) || 0);
  private _queuedTurns: SnakeDirection[] = [];
  private _timer: ReturnType<typeof setTimeout> | null = null;

  @HostListener('window:keydown', ['$event'])
  public onKey(event: KeyboardEvent): void {
    const direction = SNAKE_KEYS[event.code];
    if (direction) {
      event.preventDefault();
      if (this.$status() === 'ready') {
        this.start();
      }
      if (this.$status() === 'playing') {
        this._queueTurn(direction);
      }
      return;
    }
    if (SNAKE_START_KEYS.includes(event.code) && this.$status() !== 'playing') {
      event.preventDefault();
      this.start();
    }
  }

  public onBoardClick(): void {
    if (this.$status() !== 'playing') {
      this.start();
    }
  }

  public start(): void {
    this._stop();
    this._queuedTurns = [];
    this.$game.set(createSnakeGame(SNAKE_COLUMNS, SNAKE_ROWS));
    this.$status.set('playing');
    this._scheduleMove();
  }

  public ngOnDestroy(): void {
    this._stop();
  }

  private _queueTurn(direction: SnakeDirection): void {
    const lastDirection = this._queuedTurns.at(-1) ?? this.$game().direction;
    if (this._queuedTurns.length < SNAKE_MAX_QUEUED_TURNS && canTurn(lastDirection, direction)) {
      this._queuedTurns.push(direction);
    }
  }

  private _scheduleMove(): void {
    const delay = Math.max(SNAKE_MIN_TICK_MS, SNAKE_START_TICK_MS - this.$game().score * SNAKE_SPEEDUP_MS);
    this._timer = setTimeout(() => this._move(), delay);
  }

  private _move(): void {
    const game = this.$game();
    const next = stepSnake(game, this._queuedTurns.shift() ?? game.direction, SNAKE_COLUMNS, SNAKE_ROWS);
    this.$game.set(next);
    if (next.isDead) {
      this._gameOver(next.score);
      return;
    }
    this._scheduleMove();
  }

  private _gameOver(score: number): void {
    this.$status.set('over');
    if (score > this.$best()) {
      this.$best.set(score);
      localStorage.setItem(SNAKE_BEST_KEY, String(score));
    }
  }

  private _stop(): void {
    if (this._timer) {
      clearTimeout(this._timer);
      this._timer = null;
    }
  }
}
