import { HttpInterceptorFn, HttpResponse } from '@angular/common/http';
import { inject } from '@angular/core';
import { of, tap } from 'rxjs';
import { CACHE_RULES } from '../constants';
import { CACHE_STORE } from './cache-store';

// Caches the answers of the GET requests listed in CACHE_RULES (constants.ts).
//  - hit:  the saved answer is returned at once (no network, no progress bar, no loading delay)
//  - miss: the request goes through and its answer is saved for the rule's time to live
//  - any write (POST decision, login...) clears the whole cache, so data never looks stale after an action
// It must run BEFORE the loading interceptor (see app.config.ts), which is what makes a hit instant.
export const cacheInterceptor: HttpInterceptorFn = (req, next) => {
  const store = inject(CACHE_STORE);

  if (req.method !== 'GET') {
    return next(req).pipe(
      tap((event) => {
        if (event instanceof HttpResponse) store.clear();
      }),
    );
  }

  const rule = CACHE_RULES.find((r) => r.match.test(req.urlWithParams));
  if (!rule) return next(req);

  const hit = store.get<HttpResponse<unknown>>(req.urlWithParams);
  if (hit) return of(hit.clone());

  return next(req).pipe(
    tap((event) => {
      if (event instanceof HttpResponse) store.set(req.urlWithParams, event, rule.ttlMs);
    }),
  );
};
