import { DatePipe } from '@angular/common';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { ApiService } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { Action, ReportDetail } from '../../core/models';

const ACTIONS: { action: Action; label: string; adminOnly?: boolean }[] = [
  { action: 'dismiss', label: 'Dismiss' },
  { action: 'remove_post', label: 'Remove post' },
  { action: 'warn_author', label: 'Warn author' },
  { action: 'suspend_author', label: 'Suspend author', adminOnly: true },
];

// One report with its post, and the decision form.
// 3 clicks: open the report (queue) -> click an action -> click "Confirm" (after typing the reason).
@Component({
  selector: 'app-report-detail',
  imports: [FormsModule, RouterLink, DatePipe],
  templateUrl: './report-detail.html',
})
export class ReportDetailPage implements OnInit {
  private api = inject(ApiService);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private auth = inject(AuthService);

  report = signal<ReportDetail | null>(null);
  error = signal('');
  busy = signal(false);

  selected = signal<Action | null>(null);
  reason = signal('');

  // the suspend button only exists for admins (the API refuses moderators anyway)
  actions = computed(() => ACTIONS.filter((a) => !a.adminOnly || this.auth.isAdmin()));
  reasonValid = computed(() => this.reason().trim().length >= 5);
  // how many open reports this decision will close
  willClose = computed(() => (this.selected() === 'dismiss' ? 1 : (this.report()?.openReportsOnPost ?? 1)));

  private id = this.route.snapshot.paramMap.get('id')!;

  ngOnInit() {
    this.api.getReport(this.id).subscribe({
      next: (r) => this.report.set(r),
      error: (e) => this.error.set(e.error?.error ?? 'Could not load this report.'),
    });
  }

  confirm() {
    const action = this.selected();
    if (!action || !this.reasonValid()) return;
    this.busy.set(true);
    this.error.set('');
    this.api.decide(this.id, action, this.reason().trim()).subscribe({
      next: () => this.router.navigate(['/queue']),
      error: (e) => {
        this.busy.set(false);
        this.error.set(e.error?.error ?? 'The decision was refused.');
      },
    });
  }

  decidedBy(d: ReportDetail['decision']) {
    return typeof d?.by === 'object' ? d.by.email : '';
  }
}
