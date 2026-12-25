/* 🔔 Short messages at the bottom of the screen. Any part of the app adds one; the shell shows them. */
import { Injectable, signal } from '@angular/core';

export interface Toast {
  id: number;
  key: string;
  params?: Record<string, string | number>;
}
const SHOW_MS = 3500;

@Injectable({ providedIn: 'root' })
export class Toasts {
  private next = 1;
  private readonly list = signal<Toast[]>([]);
  readonly items = this.list.asReadonly();

  /** shows a translated text for a few seconds; `key` is a translation key */
  show(key: string, params?: Record<string, string | number>, ms = SHOW_MS): void {
    const t = { id: this.next++, key, params };
    this.list.update((l) => [...l, t]);
    setTimeout(
      () => this.dismiss(t.id),
      ms,
    ); /* a timer is the point here: the message goes away by itself */
  }

  dismiss(id: number): void {
    this.list.update((l) => l.filter((t) => t.id !== id));
  }
}
