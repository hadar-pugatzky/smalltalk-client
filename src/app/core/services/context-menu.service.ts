import { Injectable, signal } from '@angular/core';
import { ContextMenuState } from '../types/ui.types';

/** One global right-click menu (rendered by <app-context-menu> in the shell). */
@Injectable({ providedIn: 'root' })
export class ContextMenuService {
  public readonly $menu = signal<ContextMenuState | null>(null);
  public open(m: ContextMenuState): void {
    this.$menu.set(m);
  }
  public close(): void {
    this.$menu.set(null);
  }
}
