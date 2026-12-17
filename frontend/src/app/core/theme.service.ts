import { Injectable, signal } from '@angular/core';
import { STORAGE_KEYS } from './constants';
import { isDark, isTheme } from './predicates';
import { Theme } from './types';

const STORAGE_KEY = STORAGE_KEYS.theme;

// Light / dark theme. The colours are CSS variables (src/styles/_tokens.scss) that
// change with the data-theme attribute on <html>; this service only flips the attribute.
@Injectable({ providedIn: 'root' })
export class ThemeService {
  readonly theme = signal<Theme>(this.initial());

  constructor() {
    this.apply(this.theme());
  }

  toggle() {
    const next: Theme = isDark(this.theme()) ? 'light' : 'dark';
    localStorage.setItem(STORAGE_KEY, next);
    this.theme.set(next);
    this.apply(next);
  }

  // saved choice first, otherwise follow the operating system
  private initial(): Theme {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (isTheme(saved)) return saved;
    return matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }

  private apply(theme: Theme) {
    document.documentElement.setAttribute('data-theme', theme);
  }
}
