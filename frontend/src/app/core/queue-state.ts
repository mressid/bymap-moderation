import { Injectable, signal } from '@angular/core';
import { DEFAULT_PAGE_SIZE, DEFAULT_VIEW_MODE, STORAGE_KEYS } from './constants';
import { isViewMode } from './predicates';
import { ViewMode } from './types';

// The queue filters live here (not in the page component), so a moderator who opens a
// report and comes back finds the same tab, filters, search and page. Kept in memory only.
@Injectable({ providedIn: 'root' })
export class QueueState {
  status = signal('open'); // '' = all
  reason = signal('');
  city = signal('');
  search = signal('');
  page = signal(1);
  limit = signal(DEFAULT_PAGE_SIZE);
  view = signal<ViewMode>(this.savedView()); // table or cards, remembered between visits

  setView(view: ViewMode) {
    localStorage.setItem(STORAGE_KEYS.queueView, view);
    this.view.set(view);
  }

  private savedView(): ViewMode {
    const saved = localStorage.getItem(STORAGE_KEYS.queueView);
    return isViewMode(saved) ? saved : DEFAULT_VIEW_MODE;
  }

  hasFilters = () => !!(this.reason() || this.city() || this.search());

  clearFilters() {
    this.reason.set('');
    this.city.set('');
    this.search.set('');
    this.page.set(1);
  }
}
