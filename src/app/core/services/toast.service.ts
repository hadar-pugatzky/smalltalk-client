import { Injectable, signal } from '@angular/core';
import { Toast, ToastAction } from '../types/ui.types';

/** Bottom toasts (with an optional undo-style action), as in the prototype. */
@Injectable({ providedIn: 'root' })
export class ToastService {
  readonly toasts = signal<Toast[]>([]);

  push(text: string, icon = 'check', action?: ToastAction): void {
    const id = Math.random().toString(36).slice(2);
    this.toasts.update((t) => [...t, { id, text, icon, action }]);
    setTimeout(() => this.dismiss(id), action ? 5000 : 2600);
  }

  dismiss(id: string): void {
    this.toasts.update((t) => t.filter((x) => x.id !== id));
  }
}
