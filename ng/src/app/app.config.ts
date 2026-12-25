import {
  provideBrowserGlobalErrorListeners,
  provideZonelessChangeDetection,
  type ApplicationConfig,
} from '@angular/core';
import { provideRouter, withComponentInputBinding, withHashLocation } from '@angular/router';
import { routes } from './app.routes';
import { provideCore } from './core/provide';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideZonelessChangeDetection(),
    /* #/expenses: works from any folder and offline, without a server that knows the addresses */
    provideRouter(routes, withHashLocation(), withComponentInputBinding()),
    ...provideCore(),
  ],
};
