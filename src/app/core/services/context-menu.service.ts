import { Injectable, signal } from '@angular/core';

export interface MenuItem {
  icon?: string;
  label?: string;
  shortcut?: string;
  danger?: boolean;
  disabled?: boolean;
  sep?: boolean;
  onClick?: () => void;
}
export interface ContextMenuState { x: number; y: number; items: MenuItem[]; head?: string; }

/** One global right-click menu (rendered by <st-context-menu> in the shell). */
@Injectable({ providedIn: 'root' })
export class ContextMenuService {
  readonly menu = signal<ContextMenuState | null>(null);
  open(m: ContextMenuState): void { this.menu.set(m); }
  close(): void { this.menu.set(null); }
}
