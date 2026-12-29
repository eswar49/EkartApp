import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { UserRole } from '../models';
import { ApiService } from './api.service';
import { AuthService } from './auth.service';

export function roleGuard(requiredRole: UserRole): CanActivateFn {
  return (_route, state) => {
    const auth = inject(AuthService);
    const api = inject(ApiService);
    const router = inject(Router);

    if (!auth.isLoggedIn()) {
      api.showToast(`Please sign in as ${requiredRole} to access this page.`, 'error');
      return router.createUrlTree(['/login'], { queryParams: { returnUrl: state.url } });
    }

    if (auth.role() !== requiredRole) {
      api.showToast(`${requiredRole} access required.`, 'error');
      return router.createUrlTree(['/']);
    }

    return true;
  };
}
