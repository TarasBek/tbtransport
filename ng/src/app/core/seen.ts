/* 🔔 What this person has already looked at (kept on the device), to mark what changed since. */
import { Injectable, inject } from '@angular/core';
import { type Marks } from '../lib/changes';
import { LocalSettings } from './storage';

/** thing (a load, the page) → its parts as they were when last looked at */
export type SeenMarks = Record<string, Marks>;

@Injectable({ providedIn: 'root' })
export class Seen {
  private readonly settings = inject(LocalSettings);

  /** null: never looked before */
  read(what: string): SeenMarks | null {
    try {
      return JSON.parse(this.settings.get(`tb_seen_${what}`) ?? 'null') as SeenMarks | null;
    } catch {
      return null; /* a damaged note counts as none */
    }
  }
  write(what: string, m: SeenMarks): void {
    this.settings.set(`tb_seen_${what}`, JSON.stringify(m));
  }
}
