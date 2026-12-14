import { Routes } from '@angular/router';
import { authGuard } from './core/guard/auth-guard';
import { guestGuard } from './core/guard/guest-guard';
import { MainLayout } from './layouts/main-layout/main-layout';
import { MainLayoutNoFooter } from './layouts/main-layout-no-footer/main-layout-no-footer';

export const routes: Routes = [
  { path: '', redirectTo: 'home', pathMatch: 'full' },

  {
    path: '',
    component: MainLayout,
    children: [
      {
        path: 'home',
        loadComponent: () => import('./pages/home/home').then((m) => m.Home),
      },
      {
        path: 'about',
        loadComponent: () => import('./pages/about/about').then((m) => m.About),
      },
      {
        path: 'contact',
        loadComponent: () =>
          import('./pages/contact/contact').then((m) => m.Contact),
      },
      {
        path: 'explore',
        loadComponent: () =>
          import('./pages/explore/explore').then((m) => m.Explore),
      },
    ],
  },

  {
    path: 'events/organizer',
    loadComponent: () =>
      import('./pages/events/organizer/organizer-layout/organizer-layout').then(
        (m) => m.OrganizerLayout,
      ),
    canActivate: [authGuard],
    data: { hideLayout: true },
    children: [
      {
        path: '',
        redirectTo: 'dashboard',
        pathMatch: 'full',
      },
      {
        path: 'dashboard',
        loadComponent: () =>
          import('./pages/events/organizer/dashboard/dashboard').then(
            (m) => m.Dashboard,
          ),
      },
      {
        path: 'create-event',
        loadComponent: () =>
          import('./pages/events/organizer/create-event/create-event').then(
            (m) => m.CreateEvent,
          ),
      },
      {
        path: 'manage-events',
        loadComponent: () =>
          import('./pages/events/organizer/manage-events/manage-events').then(
            (m) => m.ManageEvents,
          ),
      },
      {
        path: 'manage-events/:id',
        loadComponent: () =>
          import('./pages/events/organizer/managing-event/managing-event').then(
            (m) => m.ManagingEvent,
          ),
      },

      // {
      //   path: 'finance',
      //   loadComponent: () =>
      //     import('./pages/events/organizer/finance/finance').then(
      //       (m) => m.Finance,
      //     ),
      // },
      {
        path: 'setting',
        loadComponent: () =>
          import('./pages/events/organizer/setting/setting').then(
            (m) => m.Setting,
          ),
      },
    ],
  },

  {
    path: '',
    component: MainLayoutNoFooter,
    children: [
      {
        path: 'queue',
        loadComponent: () => import('./pages/queue/queue').then((m) => m.Queue),
        canActivate: [authGuard],
      },
      // Public on purpose: invitees may not have an account yet. No authGuard.
      {
        path: 'staff-invite',
        loadComponent: () =>
          import('./pages/staff-invite/staff-invite').then(
            (m) => m.StaffInvite,
          ),
      },
      {
        path: 'check-in',
        loadComponent: () =>
          import('./pages/check-in/check-in').then((m) => m.CheckIn),
        canActivate: [authGuard],
      },
      {
        path: 'check-in/:id',
        loadComponent: () =>
          import('./pages/check-in-door/check-in-door').then(
            (m) => m.CheckInDoor,
          ),
        canActivate: [authGuard],
      },
      {
        path: 'events/:id',
        loadComponent: () =>
          import('./pages/event-details/event-details').then(
            (m) => m.EventDetails,
          ),
      },
      {
        path: 'payment',
        loadComponent: () =>
          import('./pages/payments/payments').then((m) => m.Payment),
        canActivate: [authGuard],
      },
      {
        path: 'profile',
        loadComponent: () =>
          import('./pages/profile/profile').then((m) => m.Profile),
        canActivate: [authGuard],
      },
      {
        path: 'booking-details/:id',
        loadComponent: () =>
          import('./pages/booking-details/booking-details').then(
            (m) => m.BookingDetails,
          ),
        canActivate: [authGuard],
      },
    ],
  },

  {
    path: 'payments/payment-callback',
    loadComponent: () =>
      import('./pages/payments/payment-callback/payment-callback').then(
        (m) => m.PaymentCallback,
      ),
    canActivate: [authGuard],
  },
  {
    path: 'auth',
    children: [
      {
        path: 'authentication',
        loadComponent: () =>
          import('./pages/auth/authentication/authentication').then(
            (m) => m.Authentication,
          ),
        canActivate: [guestGuard],
      },
      {
        path: 'forgot-password',
        loadComponent: () =>
          import('./pages/auth/forgot-password/forgot-password').then(
            (m) => m.ForgotPassword,
          ),
      },
      {
        path: 'reset-password',
        loadComponent: () =>
          import('./pages/auth/reset-password/reset-password').then(
            (m) => m.ResetPassword,
          ),
      },
    ],
  },

  // Provider's own layout
  // {
  //   path: 'listings/provider',
  //   loadComponent: () =>
  //     import('./pages/listings/provider/providers-layout/providers-layout')
  //       .then(m => m.ProvidersLayout),
  //   canActivate: [authGuard],
  //   children: [
  //     {
  //       path: '',
  //       redirectTo: 'dashboard',
  //       pathMatch: 'full',
  //     },
  //     {
  //       path: 'dashboard',
  //       loadComponent: () =>
  //         import('./pages/listings/provider/dashboard/dashboard')
  //           .then(m => m.Dashboard),
  //     },
  //     {
  //       path: 'list-space',
  //       loadComponent: () =>
  //         import('./pages/listings/provider/list-space/list-space')
  //           .then(m => m.ListSpace),
  //     },
  //     {
  //       path: 'manage-listings',
  //       loadComponent: () =>
  //         import('./pages/listings/provider/manage-listings/manage-listings')
  //           .then(m => m.ManageListings),
  //     },
  //   ],
  // },

  { path: 'my-booking', redirectTo: 'queue' },
  { path: '**', redirectTo: 'home' },
];
