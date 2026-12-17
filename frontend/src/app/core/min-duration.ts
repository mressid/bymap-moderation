import { Observable, concatMap, defer, map, timer } from 'rxjs';
import { MIN_LOADING_MS } from './constants';

// Minimum time a request takes (MIN_LOADING_MS in constants.ts, 0 = no delay), so that a very
// fast answer does not make the progress bar / skeleton flash for a split second.

/**
 * Holds back every value of the stream until at least `ms` have passed since it was
 * subscribed to (order is kept). Errors are not delayed.
 *
 * Note: an HTTP call emits several events (the "request sent" event first, then the
 * response), so this delays each event instead of pairing the stream with a timer.
 */
export const minDuration =
  <T>(ms = MIN_LOADING_MS) =>
  (source: Observable<T>): Observable<T> =>
    defer(() => {
      const startedAt = Date.now();
      return source.pipe(
        concatMap((value) => timer(Math.max(0, ms - (Date.now() - startedAt))).pipe(map(() => value))),
      );
    });
