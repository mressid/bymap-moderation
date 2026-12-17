import { Injectable, Pipe, PipeTransform, inject, signal } from '@angular/core';
import { STORAGE_KEYS } from './constants';
import { EN, TextKey } from './i18n.en';
import { FR } from './i18n.fr';
import { isFrench, isLang } from './predicates';
import { Lang } from './types';

const DICTIONARIES: Record<Lang, Record<string, string>> = { en: EN, fr: FR };
const STORAGE_KEY = STORAGE_KEYS.lang;

// Tiny home-made translation layer: the current language is a signal, so every
// text bound to it updates instantly when the user switches (no reload).
@Injectable({ providedIn: 'root' })
export class I18n {
  readonly lang = signal<Lang>(this.initial());

  private initial(): Lang {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (isLang(saved)) return saved;
    return navigator.language.toLowerCase().startsWith('fr') ? 'fr' : 'en';
  }

  setLang(lang: Lang) {
    localStorage.setItem(STORAGE_KEY, lang);
    document.documentElement.lang = lang;
    this.lang.set(lang);
  }

  toggle() {
    this.setLang(isFrench(this.lang()) ? 'en' : 'fr');
  }

  /** Text for a key, with {placeholders} replaced. A missing key shows the key itself. */
  t(key: string, params: Record<string, string | number> = {}): string {
    const text = DICTIONARIES[this.lang()][key] ?? key;
    return text.replace(/\{(\w+)\}/g, (_, name) => String(params[name] ?? ''));
  }

  /** 93600000 ms -> "1d 2h" (en) / "1j 2h" (fr). */
  duration(ms: number): string {
    const minutes = Math.max(0, Math.round(ms / 60000));
    const d = Math.floor(minutes / 1440);
    const h = Math.floor((minutes % 1440) / 60);
    const m = minutes % 60;
    if (d > 0) return `${d}${this.t('time.d')} ${h}${this.t('time.h')}`;
    if (h > 0) return `${h}${this.t('time.h')} ${m}${this.t('time.m')}`;
    return `${m}${this.t('time.m')}`;
  }

  /** Date formatted for the current language, e.g. "17 déc. 2026, 21:57". */
  date(value: string | Date, style: 'datetime' | 'short' | 'date' | 'day' = 'datetime', timeZone?: string): string {
    const options: Intl.DateTimeFormatOptions =
      style === 'short'
        ? { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }
        : style === 'datetime'
        ? { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }
        : style === 'date'
          ? { day: '2-digit', month: 'short', year: 'numeric' }
          : { day: '2-digit', month: 'short' };
    return new Intl.DateTimeFormat(this.lang(), { ...options, timeZone }).format(new Date(value));
  }
}

// {{ 'queue.title' | t }}  or  {{ 'detail.willClose' | t: { n: 3 } }}
// impure on purpose: a pure pipe would not re-run when only the language signal changes.
@Pipe({ name: 't', pure: false })
export class TPipe implements PipeTransform {
  private i18n = inject(I18n);
  transform(key: string, params?: Record<string, string | number>) {
    return this.i18n.t(key, params);
  }
}

// {{ report.createdAt | fdate }}  /  | fdate: 'day'
@Pipe({ name: 'fdate', pure: false })
export class FDatePipe implements PipeTransform {
  private i18n = inject(I18n);
  transform(value: string | Date, style: 'datetime' | 'short' | 'date' | 'day' = 'datetime', timeZone?: string) {
    return this.i18n.date(value, style, timeZone);
  }
}

// {{ milliseconds | dur }}
@Pipe({ name: 'dur', pure: false })
export class DurPipe implements PipeTransform {
  private i18n = inject(I18n);
  transform(ms: number) {
    return this.i18n.duration(ms);
  }
}
