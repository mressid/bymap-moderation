import { DatePipe, JsonPipe } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { ApiService } from '../../core/api.service';
import { AuditEntry } from '../../core/models';
import { Pager } from '../../shared/pager';

const LIMIT = 20;

// Audit log (admin only): who did what and when, with the state before / after.
@Component({
  selector: 'app-audit',
  imports: [DatePipe, JsonPipe, Pager],
  templateUrl: './audit.html',
})
export class AuditPage implements OnInit {
  private api = inject(ApiService);

  items = signal<AuditEntry[]>([]);
  total = signal(0);
  page = signal(1);
  limit = LIMIT;
  error = signal('');

  ngOnInit() {
    this.load();
  }

  goTo(page: number) {
    this.page.set(page);
    this.load();
  }

  private load() {
    this.api.listAuditLogs(this.page(), LIMIT).subscribe({
      next: (res) => {
        this.items.set(res.items);
        this.total.set(res.total);
      },
      error: () => this.error.set('Could not load the audit log.'),
    });
  }
}
