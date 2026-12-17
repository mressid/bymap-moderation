import { HttpInterceptorFn } from '@angular/common/http';
import { timeout } from 'rxjs';
import { HTTP_TIMEOUT_MS } from './constants';

// An API call that gets no answer within HTTP_TIMEOUT_MS fails with a TimeoutError
// (shown to the user as "the server took too long to answer") instead of loading forever.
export const timeoutInterceptor: HttpInterceptorFn = (req, next) => next(req).pipe(timeout({ each: HTTP_TIMEOUT_MS }));
