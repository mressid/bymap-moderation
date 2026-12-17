import { InjectionToken, Provider } from '@angular/core';
import { LRUCache } from 'lru-cache';
import { CACHE_DRIVER, CACHE_MAX_ENTRIES } from '../constants';
import { CacheOptions, CacheStore } from '../types';

/** Cache kept in the browser memory, built on the `lru-cache` library:
 *  every entry has its own time to live, and when the cache is full the least recently used entry is dropped. */
export class MemoryCacheStore implements CacheStore {
  private cache: LRUCache<string, object>;

  constructor(maxEntries: number) {
    this.cache = new LRUCache<string, object>({ max: maxEntries });
  }

  get<T>(key: string): T | undefined {
    return this.cache.get(key) as T | undefined;
  }

  set<T>(key: string, value: T, ttlMs: number): void {
    this.cache.set(key, value as object, { ttl: ttlMs });
  }

  delete(key: string): void {
    this.cache.delete(key);
  }

  deleteByPrefix(prefix: string): void {
    for (const key of [...this.cache.keys()]) {
      if (key.startsWith(prefix)) this.cache.delete(key);
    }
  }

  clear(): void {
    this.cache.clear();
  }
}

/** "No cache": every call misses. Useful to switch caching off without touching the code that uses it. */
export class NoCacheStore implements CacheStore {
  get<T>(_key: string): T | undefined {
    return undefined;
  }
  set<T>(_key: string, _value: T, _ttlMs: number): void {}
  delete(_key: string): void {}
  deleteByPrefix(_prefix: string): void {}
  clear(): void {}
}

/** The code asks for this token and gets whichever cache solution was provided. */
export const CACHE_STORE = new InjectionToken<CacheStore>('CACHE_STORE');

/**
 * Chooses the cache solution (call it in app.config.ts). With no argument the defaults of constants.ts apply.
 * To plug in your own solution, skip this function and provide the token yourself:
 *   { provide: CACHE_STORE, useClass: MyCacheStore }
 */
export function provideCache(options: Partial<CacheOptions> = {}): Provider {
  const { driver, maxEntries } = { driver: CACHE_DRIVER, maxEntries: CACHE_MAX_ENTRIES, ...options };
  return {
    provide: CACHE_STORE,
    useFactory: (): CacheStore => (driver === 'none' ? new NoCacheStore() : new MemoryCacheStore(maxEntries)),
  };
}
