import { Component, inject, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from '../../core/auth.service';
import { TPipe } from '../../core/i18n';
import { Icon } from '../../shared/icon';
import { Prefs } from '../../shared/prefs';

@Component({
  selector: 'app-login',
  imports: [FormsModule, Icon, Prefs, TPipe],
  templateUrl: './login.html',
})
export class Login {
  private auth = inject(AuthService);
  private router = inject(Router);

  email = signal('');
  password = signal('');
  errorKey = signal('');
  busy = signal(false);

  submit() {
    this.busy.set(true);
    this.errorKey.set('');
    this.auth.login(this.email(), this.password()).subscribe({
      next: () => this.router.navigate(['/queue']),
      error: (e: HttpErrorResponse) => {
        this.busy.set(false);
        this.errorKey.set(e.status === 403 ? 'login.staff' : e.status === 401 ? 'login.invalid' : 'error.generic');
      },
    });
  }
}
