import { HttpErrorResponse } from '@angular/common/http';
import { TimeoutError } from 'rxjs';

// Maps an HTTP error to a translation key, so error messages follow the chosen language
// (the API's own messages are in English).
export function errorKey(e: unknown): string {
  if (e instanceof TimeoutError) return 'error.timeout';
  const status = e instanceof HttpErrorResponse ? e.status : 0;
  if (status === 400) return 'error.invalid';
  if (status === 403) return 'error.forbidden';
  if (status === 404) return 'error.notFound';
  if (status === 409) return 'error.closed';
  return 'error.generic';
}
