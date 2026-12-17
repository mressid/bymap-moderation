import { Injectable, signal } from '@angular/core';

// The queue filters live here (not in the page component), so a moderator who opens a
// report and comes back finds the same tab, filters, search and page. Kept in memory only.
@Injectable({ providedIn: 'root' })
export class QueueState {
  status = signal('open'); // '' = all
  reason = signal('');
  city = signal('');
  search = signal('');
  page = signal(1);
  limit = signal(25);

  hasFilters = () => !!(this.reason() || this.city() || this.search());

  clearFilters() {
    this.reason.set('');
    this.city.set('');
    this.search.set('');
    this.page.set(1);
  }
}
