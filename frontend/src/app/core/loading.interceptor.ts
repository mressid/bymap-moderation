import { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { finalize } from 'rxjs';
import { LoadingService } from './loading.service';
import { minDuration } from './min-duration';

// For every API call: tell the progress bar when it starts and ends (success or error),
// and make the answer arrive after a minimum time (see min-duration.ts), so the bar and
// the skeletons are visible long enough to look smooth instead of flashing.
export const loadingInterceptor: HttpInterceptorFn = (req, next) => {
  const loading = inject(LoadingService);
  loading.start();
  return next(req).pipe(
    minDuration(),
    finalize(() => loading.end()),
  );
};
