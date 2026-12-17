import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { CacheOptions } from '../types';
import { MemoryCacheStore, NoCacheStore, provideCache } from './cache-store';
import { cacheInterceptor } from './cache.interceptor';

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

describe('MemoryCacheStore (lru-cache)', () => {
  it('returns what was stored, and undefined for an unknown key', () => {
    const store = new MemoryCacheStore(10);
    store.set('a', { n: 1 }, 1000);
    expect(store.get('a')).toEqual({ n: 1 });
    expect(store.get('missing')).toBeUndefined();
  });

  it('forgets an entry once its time to live is over', async () => {
    const store = new MemoryCacheStore(10);
    store.set('a', { n: 1 }, 20);
    expect(store.get('a')).toBeDefined();
    await wait(50);
    expect(store.get('a')).toBeUndefined();
  });

  it('drops the least recently used entry when it is full', () => {
    const store = new MemoryCacheStore(2);
    store.set('a', { n: 1 }, 1000);
    store.set('b', { n: 2 }, 1000);
    store.get('a'); // "a" is now more recent than "b"
    store.set('c', { n: 3 }, 1000);
    expect(store.get('b')).toBeUndefined();
    expect(store.get('a')).toBeDefined();
    expect(store.get('c')).toBeDefined();
  });

  it('deletes by prefix and clears everything', () => {
    const store = new MemoryCacheStore(10);
    store.set('/api/stats?days=7', { n: 1 }, 1000);
    store.set('/api/stats?days=30', { n: 2 }, 1000);
    store.set('/api/cities', { n: 3 }, 1000);
    store.deleteByPrefix('/api/stats');
    expect(store.get('/api/stats?days=7')).toBeUndefined();
    expect(store.get('/api/cities')).toBeDefined();
    store.clear();
    expect(store.get('/api/cities')).toBeUndefined();
  });
});

describe('NoCacheStore', () => {
  it('never remembers anything', () => {
    const store = new NoCacheStore();
    store.set('a', { n: 1 }, 1000);
    expect(store.get('a')).toBeUndefined();
  });
});

describe('cacheInterceptor', () => {
  function setup(options: Partial<CacheOptions> = {}) {
    TestBed.configureTestingModule({
      providers: [provideCache(options), provideHttpClient(withInterceptors([cacheInterceptor])), provideHttpClientTesting()],
    });
    return { http: TestBed.inject(HttpClient), backend: TestBed.inject(HttpTestingController) };
  }

  it('serves the second identical GET from the cache (one network request)', () => {
    const { http, backend } = setup();
    const results: unknown[] = [];

    http.get('/api/cities').subscribe((r) => results.push(r));
    backend.expectOne('/api/cities').flush([{ name: 'Tunis' }]);
    http.get('/api/cities').subscribe((r) => results.push(r));
    backend.expectNone('/api/cities'); // answered by the cache

    expect(results).toEqual([[{ name: 'Tunis' }], [{ name: 'Tunis' }]]);
  });

  it('uses the query string as part of the key', () => {
    const { http, backend } = setup();
    http.get('/api/stats?days=7').subscribe();
    backend.expectOne('/api/stats?days=7').flush({});
    http.get('/api/stats?days=30').subscribe();
    backend.expectOne('/api/stats?days=30').flush({}); // a different URL is a different entry
  });

  it('never caches URLs that have no rule (audit log)', () => {
    const { http, backend } = setup();
    http.get('/api/audit-logs?page=1').subscribe();
    backend.expectOne('/api/audit-logs?page=1').flush({});
    http.get('/api/audit-logs?page=1').subscribe();
    backend.expectOne('/api/audit-logs?page=1').flush({});
  });

  it('a write (POST) clears the cache, so the next GET goes to the network', () => {
    const { http, backend } = setup();
    http.get('/api/stats?days=14').subscribe();
    backend.expectOne('/api/stats?days=14').flush({ n: 1 });

    http.post('/api/reports/1/decision', {}).subscribe();
    backend.expectOne('/api/reports/1/decision').flush({});

    http.get('/api/stats?days=14').subscribe();
    backend.expectOne('/api/stats?days=14').flush({ n: 2 });
  });

  it('with the "none" driver every GET goes to the network', () => {
    const { http, backend } = setup({ driver: 'none' });
    http.get('/api/cities').subscribe();
    backend.expectOne('/api/cities').flush([]);
    http.get('/api/cities').subscribe();
    backend.expectOne('/api/cities').flush([]);
  });
});
