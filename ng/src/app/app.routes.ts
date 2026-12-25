/* Addresses of the screens. Each screen is loaded only when it is opened. */
import { type Routes } from '@angular/router';
import { signedIn } from './core/auth.guard';

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'expenses' },
  {
    path: 'login',
    loadComponent: () => import('./features/login/login.page').then((m) => m.LoginPage),
  },
  {
    path: 'expenses',
    canActivate: [signedIn],
    loadComponent: () => import('./features/expenses/expenses.page').then((m) => m.ExpensesPage),
  },
  {
    path: 'trips',
    canActivate: [signedIn],
    loadComponent: () => import('./features/trips/trips.page').then((m) => m.TripsPage),
  },
  {
    path: 'showcase',
    loadComponent: () => import('./features/showcase/showcase.page').then((m) => m.ShowcasePage),
  },
  { path: '**', redirectTo: 'expenses' },
];
