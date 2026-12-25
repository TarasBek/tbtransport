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
export interface Choice {
  value: string;
  label: string;
  danger?: boolean;
}
export interface PromptOptions extends ConfirmOptions {
  placeholder: string;
  /** what the box starts with */
  value?: string;
  type?: 'text' | 'tel';
}
export interface OpenDialog extends ConfirmOptions {
  /** a text box in the window (prompt); its placeholder */
  input?: string;
  value?: string;
  type?: 'text' | 'tel';
  /** buttons to choose from (choose); the chosen value comes back as the text */
  choices?: Choice[];
  answer: (ok: boolean, text?: string) => void;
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

  /** a window with a text box: the typed text, or null when cancelled */
  prompt(o: PromptOptions): Promise<string | null> {
    this.current()?.answer(false);
    return new Promise((resolve) => {
      this.open.set({
        ...o,
        input: o.placeholder,
        answer: (ok, text) => {
          this.open.set(null);
          resolve(ok ? (text ?? '') : null);
        },
      });
    });
  }

  /** a window with a few choices: the chosen value, or null when cancelled */
  choose(o: {
    icon?: string;
    title: string;
    text?: string;
    cancel: string;
    choices: Choice[];
  }): Promise<string | null> {
    this.current()?.answer(false);
    return new Promise((resolve) => {
      this.open.set({
        ...o,
        ok: '',
        answer: (ok, value) => {
          this.open.set(null);
          resolve(ok && value ? value : null);
        },
      });
    });
  }
}
