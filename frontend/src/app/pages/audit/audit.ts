import { JsonPipe } from '@angular/common';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { ApiService } from '../../core/api.service';
import { errorKey } from '../../core/errors';
import { FDatePipe, TPipe } from '../../core/i18n';
import { DEFAULT_PAGE_SIZE, SKELETON_ROWS } from '../../core/constants';
import { AuditEntry } from '../../core/types';
import { Pager } from '../../shared/pager';

// Audit log (admin only): who did what and when, with the state before / after.
@Component({
  selector: 'app-audit',
  imports: [JsonPipe, TPipe, FDatePipe, Pager],
  templateUrl: './audit.html',
})
export class AuditPage implements OnInit {
  private api = inject(ApiService);

  items = signal<AuditEntry[]>([]);
  total = signal(0);
  page = signal(1);
  limit = signal(DEFAULT_PAGE_SIZE);
  loading = signal(false);
  errorKey = signal('');

  skeletonRows = Array.from({ length: SKELETON_ROWS });
  skeletonWidths = [120, 150, 130, 110, 200, 60];
  showSkeleton = computed(() => this.loading() && this.items().length === 0);

  ngOnInit() {
    this.load();
  }

  goTo(page: number) {
    this.page.set(page);
    this.load();
  }

  setLimit(limit: number) {
    this.limit.set(limit);
    this.goTo(1);
  }

  private load() {
    this.loading.set(true);
    this.api.listAuditLogs(this.page(), this.limit()).subscribe({
      next: (res) => {
        this.items.set(res.items);
        this.total.set(res.total);
        this.loading.set(false);
      },
      error: (e) => {
        this.errorKey.set(errorKey(e));
        this.loading.set(false);
      },
    });
  }
}
