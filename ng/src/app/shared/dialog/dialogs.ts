/* Asks the user to confirm something: `if (await dialogs.confirm({...}))`. One window at a time;
   the window itself is drawn by <tb-dialog-host> in the app shell. */
import { Injectable, signal } from '@angular/core';

export interface ConfirmOptions {
  icon?: string;
  title: string;
  text?: string;
  /** a second grey line, e.g. what else is removed */
  note?: string;
  ok: string;
  cancel: string;
  danger?: boolean;
}
export interface OpenDialog extends ConfirmOptions {
  answer: (ok: boolean) => void;
}

@Injectable({ providedIn: 'root' })
export class Dialogs {
  private readonly open = signal<OpenDialog | null>(null);
  readonly current = this.open.asReadonly();

  confirm(o: ConfirmOptions): Promise<boolean> {
    this.current()?.answer(false);
    return new Promise((resolve) => {
      this.open.set({
        ...o,
        answer: (ok) => {
          this.open.set(null);
          resolve(ok);
        },
      });
    });
  }
}
