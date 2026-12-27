/* ⚠️ What went wrong, in words for people. Unexpected errors end up here instead of a blank screen. */
import { ErrorHandler, Injectable, Injector, inject } from '@angular/core';
import { ErrorReports } from './error-reports';
import { Toasts } from './toasts';

const NET =
  /failed to fetch|networkerror|network request failed|load failed|fetch failed|timeout|aborted|err_internet|err_name_not_resolved/i;

/** true when the error means «no internet» (then the change waits on the phone) */
export function isNetworkError(e: unknown): boolean {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return true;
  const o = (e ?? {}) as { message?: string; code?: string; details?: string };
  return NET.test(String(o.message ?? o.code ?? o.details ?? e));
}

let onShown: ((e: unknown) => void) | null = null;

/** a short code of an error to show after a message («…: 42501»); the owner gets to know about it too */
export function errorCode(e: unknown): string {
  if (!isNetworkError(e)) onShown?.(e);
  const o = (e ?? {}) as { code?: string; message?: string };
  return String(o.code ?? o.message ?? e);
}

@Injectable()
export class AppErrorHandler implements ErrorHandler {
  private readonly toasts = inject(Toasts);
  private readonly injector = inject(Injector);

  constructor() {
    onShown = (e) => this.report(e);
  }

  handleError(error: unknown): void {
    console.error(error);
    this.toasts.show('errors.unexpected');
    if (!isNetworkError(error)) this.report(error);
  }

  /** asked for late: the handler is there before everything else */
  private report(e: unknown): void {
    try {
      this.injector.get(ErrorReports).add(e);
    } catch (failed) {
      console.error(failed); /* the report must never break the screen */
    }
  }
}
