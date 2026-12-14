import { Injectable, signal } from '@angular/core';
import { ContextMenuState } from './context-menu.types';

/** One global right-click menu (rendered by <st-context-menu> in the shell). */
@Injectable({ providedIn: 'root' })
export class ContextMenuService {
  readonly menu = signal<ContextMenuState | null>(null);
  open(m: ContextMenuState): void {
    this.menu.set(m);
  }
  close(): void {
    this.menu.set(null);
  }
}
