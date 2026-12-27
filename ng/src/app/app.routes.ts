/* Addresses of the screens. Each screen is loaded only when it is opened. */
import { type Routes } from '@angular/router';
import { signedIn } from './core/auth.guard';

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'status' },
  {
    /* the logists' page (public status link): no account needed */
    path: 'view',
    loadComponent: () => import('./features/view/view.page').then((m) => m.ViewPage),
  },
  {
    /* where the e-mail links land (new password, confirmed address) */
    path: 'reset',
    loadComponent: () => import('./features/reset/reset.page').then((m) => m.ResetPage),
  },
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
    path: 'status',
    canActivate: [signedIn],
    loadComponent: () => import('./features/status/status.page').then((m) => m.StatusPage),
  },
  {
    path: 'trips',
    canActivate: [signedIn],
    loadComponent: () => import('./features/trips/trips.page').then((m) => m.TripsPage),
  },
  {
    path: 'cabinet',
    canActivate: [signedIn],
    children: [
      {
        path: '',
        loadComponent: () =>
          import('./features/cabinet/home/cabinet.page').then((m) => m.CabinetPage),
      },
      {
        path: 'admin',
        loadComponent: () => import('./features/owner/stats.page').then((m) => m.StatsPage),
      },
      {
        path: 'inbox',
        loadComponent: () => import('./features/owner/ideas.page').then((m) => m.IdeasPage),
      },
      {
        path: 'errors',
        loadComponent: () => import('./features/owner/errors.page').then((m) => m.ErrorsPage),
      },
      {
        path: 'firms',
        loadComponent: () => import('./features/owner/firms.page').then((m) => m.FirmsPage),
      },
      {
        path: 'backup',
        loadComponent: () =>
          import('./features/cabinet/backup/backup.page').then((m) => m.BackupPage),
      },
      {
        path: 'firm',
        loadComponent: () => import('./features/cabinet/firm/firm.page').then((m) => m.FirmPage),
      },
      {
        path: 'profile',
        loadComponent: () =>
          import('./features/cabinet/profile/profile.page').then((m) => m.ProfilePage),
      },
      {
        path: 'analytics',
        loadComponent: () =>
          import('./features/cabinet/analytics/analytics.page').then((m) => m.AnalyticsPage),
      },
      {
        path: 'cadences',
        loadComponent: () =>
          import('./features/cabinet/cadences/cadences.page').then((m) => m.CadencesPage),
      },
      {
        path: 'export',
        loadComponent: () =>
          import('./features/cabinet/export/export.page').then((m) => m.ExportPage),
      },
      {
        path: 'parts',
        loadComponent: () => import('./features/cabinet/parts/parts.page').then((m) => m.PartsPage),
      },
    ],
  },
  {
    path: 'planner',
    canActivate: [signedIn],
    loadComponent: () => import('./features/planner/planner.page').then((m) => m.PlannerPage),
  },
  {
    path: 'loads',
    canActivate: [signedIn],
    loadComponent: () => import('./features/loads/loads.page').then((m) => m.LoadsPage),
  },
  {
    path: 'loads/new',
    canActivate: [signedIn],
    loadComponent: () => import('./features/loads/form/load-form.page').then((m) => m.LoadFormPage),
  },
  {
    path: 'groups',
    canActivate: [signedIn],
    loadComponent: () => import('./features/groups/groups.page').then((m) => m.GroupsPage),
  },
  {
    path: 'showcase',
    loadComponent: () => import('./features/showcase/showcase.page').then((m) => m.ShowcasePage),
  },
  { path: '**', redirectTo: 'status' },
];
