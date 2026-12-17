import { ApplicationConfig, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { provideRouter } from '@angular/router';
import { routes } from './app.routes';
import { authInterceptor } from './core/auth.interceptor';
import { provideCache } from './core/cache/cache-store';
import { cacheInterceptor } from './core/cache/cache.interceptor';
import { loadingInterceptor } from './core/loading.interceptor';
import { timeoutInterceptor } from './core/timeout.interceptor';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(routes),
    provideCache(), // the cache solution (memory by default, see core/constants.ts)
    // Order matters: the cache comes first so that a cache hit skips the loading bar and delay;
    // the timeout sits next to the network so that it only measures the real request.
    provideHttpClient(withInterceptors([cacheInterceptor, loadingInterceptor, timeoutInterceptor, authInterceptor])),
  ],
};
