/* 🔒 Screens with own data need a signed-in user; otherwise the sign-in page opens. */
import { inject } from '@angular/core';
import { toObservable } from '@angular/core/rxjs-interop';
import { Router, type CanActivateFn } from '@angular/router';
import { filter, map, take } from 'rxjs';
import { Auth } from './auth';

export const signedIn: CanActivateFn = () => {
  const auth = inject(Auth),
    router = inject(Router);
  return toObservable(auth.user).pipe(
    filter((u) => u !== undefined),
    take(1),
    map((u) => (u ? true : router.createUrlTree(['/login']))),
  );
};
