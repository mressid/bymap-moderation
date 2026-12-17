import { Component, inject } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from './core/auth.service';
import { NAV_SECTIONS } from './core/constants';
import { TPipe } from './core/i18n';
import { Icon } from './shared/icon';
import { Prefs } from './shared/prefs';
import { ProgressBar } from './shared/progress-bar';
import { RightRail } from './shared/right-rail';

// App shell: sidebar (navigation depends on the role) + the routed page.
// Without a session (login page) only the page is shown.
@Component({
  selector: 'app-root',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, Icon, Prefs, ProgressBar, RightRail, TPipe],
  templateUrl: './app.html',
})
export class App {
  protected auth = inject(AuthService);
  protected sections = NAV_SECTIONS;
}
