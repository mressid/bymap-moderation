import { DatePipe } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ApiService } from '../../core/api.service';
import { City, REASONS, ReportListItem } from '../../core/models';
import { Pager } from '../../shared/pager';

const LIMIT = 15;

// Moderation queue: reports oldest first, with filters and pagination.
@Component({
  selector: 'app-queue',
  imports: [FormsModule, RouterLink, DatePipe, Pager],
  templateUrl: './queue.html',
})
export class Queue implements OnInit {
  private api = inject(ApiService);

  reasons = REASONS;
  cities = signal<City[]>([]);
  items = signal<ReportListItem[]>([]);
  total = signal(0);
  page = signal(1);
  limit = LIMIT;
  loading = signal(false);
  error = signal('');

  // filters ('' = no filter). The queue shows open reports by default.
  status = signal('open');
  reason = signal('');
  city = signal('');

  ngOnInit() {
    this.api.listCities().subscribe((c) => this.cities.set(c));
    this.load();
  }

  // A filter changed: go back to page 1.
  onFilter() {
    this.page.set(1);
    this.load();
  }

  goTo(page: number) {
    this.page.set(page);
    this.load();
  }

  private load() {
    this.loading.set(true);
    this.error.set('');
    this.api
      .listReports({ status: this.status(), reason: this.reason(), city: this.city(), page: this.page(), limit: LIMIT })
      .subscribe({
        next: (res) => {
          this.items.set(res.items);
          this.total.set(res.total);
          this.loading.set(false);
        },
        error: () => {
          this.error.set('Could not load the reports.');
          this.loading.set(false);
        },
      });
  }

  excerpt(text: string) {
    return text.length > 70 ? text.slice(0, 70) + '…' : text;
  }
}
