import { Component, computed, inject } from '@angular/core';
import { I18n, TPipe } from '../core/i18n';
import { isDark } from '../core/predicates';
import { ThemeService } from '../core/theme.service';
import { Icon } from './icon';

// The two switches: language (FR/EN) and theme (light/dark).
// Used in the sidebar and on the login page.
@Component({
  selector: 'app-prefs',
  imports: [Icon, TPipe],
  template: `
    <button type="button" class="pref-btn" [attr.title]="'prefs.lang' | t" [attr.aria-label]="'prefs.lang' | t" (click)="i18n.toggle()">
      <app-icon name="globe" /> {{ i18n.lang().toUpperCase() }}
    </button>
    <button type="button" class="pref-btn" [attr.title]="'prefs.theme' | t" [attr.aria-label]="'prefs.theme' | t" (click)="theme.toggle()">
      <app-icon [name]="themeIcon()" />
    </button>
  `,
  host: { class: 'prefs' },
})
export class Prefs {
  protected i18n = inject(I18n);
  protected theme = inject(ThemeService);
  protected themeIcon = computed(() => (isDark(this.theme.theme()) ? 'moon' : 'sun'));
}
