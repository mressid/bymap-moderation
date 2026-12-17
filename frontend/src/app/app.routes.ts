import { Routes } from '@angular/router';
import { adminGuard, authGuard, guestGuard } from './core/guards';

// Pages are lazy-loaded: each one is downloaded only when first visited.
export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'queue' },
  { path: 'login', canActivate: [guestGuard], loadComponent: () => import('./pages/login/login').then((m) => m.Login) },
  { path: 'queue', canActivate: [authGuard], loadComponent: () => import('./pages/queue/queue').then((m) => m.Queue) },
  {
    path: 'reports/:id',
    canActivate: [authGuard],
    loadComponent: () => import('./pages/report-detail/report-detail').then((m) => m.ReportDetailPage),
  },
  { path: 'stats', canActivate: [authGuard], loadComponent: () => import('./pages/stats/stats').then((m) => m.StatsPage) },
  {
    path: 'campaigns',
    canActivate: [authGuard, adminGuard],
    loadComponent: () => import('./pages/campaigns/campaigns').then((m) => m.CampaignsPage),
  },
  {
    path: 'audit',
    canActivate: [authGuard, adminGuard],
    loadComponent: () => import('./pages/audit/audit').then((m) => m.AuditPage),
  },
  { path: '**', redirectTo: 'queue' },
];
