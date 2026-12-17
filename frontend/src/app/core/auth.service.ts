import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { tap } from 'rxjs';
import { CACHE_STORE } from './cache/cache-store';
import { STORAGE_KEYS } from './constants';
import { isAdmin, isModerator } from './predicates';
import { Session } from './types';

const KEY = STORAGE_KEYS.session;

// Keeps the logged-in user and JWT. sessionStorage: cleared when the tab is closed.
@Injectable({ providedIn: 'root' })
export class AuthService {
  private http = inject(HttpClient);
  private router = inject(Router);
  private cache = inject(CACHE_STORE);

  private session = signal<Session | null>(this.restore());
  readonly user = computed(() => this.session()?.user ?? null);
  readonly isModerator = computed(() => isModerator(this.user()));
  readonly isAdmin = computed(() => isAdmin(this.user()));

  get token(): string | null {
    return this.session()?.token ?? null;
  }

  login(email: string, password: string) {
    return this.http.post<Session>('/api/auth/login', { email, password }).pipe(
      tap((s) => {
        sessionStorage.setItem(KEY, JSON.stringify(s));
        this.session.set(s);
      }),
    );
  }

  logout() {
    sessionStorage.removeItem(KEY);
    this.session.set(null);
    this.cache.clear(); // never show the previous user's data to the next one
    this.router.navigate(['/login']);
  }

  private restore(): Session | null {
    try {
      return JSON.parse(sessionStorage.getItem(KEY) ?? 'null');
    } catch {
      return null;
    }
  }
}
