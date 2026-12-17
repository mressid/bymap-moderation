import { Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { EMPTY, Subject, catchError, debounceTime, distinctUntilChanged, switchMap, tap } from 'rxjs';
import { ApiService } from '../../core/api.service';
import { errorKey } from '../../core/errors';
import { FDatePipe, DurPipe, I18n, TPipe } from '../../core/i18n';
import { KPI_FETCH_DAYS, KPI_WINDOW_DAYS, HOUR_MS, REASONS, SEARCH_DEBOUNCE_MS, SKELETON_ROWS, VIEW_MODES } from '../../core/constants';
import { isClosed, isNull, isOpen, isTableView } from '../../core/predicates';
import { City, ReportListItem, Stats, ViewMode } from '../../core/types';
import { QueueState } from '../../core/queue-state';
import { Icon } from '../../shared/icon';
import { Kpi } from '../../shared/kpi-card';
import { Pager } from '../../shared/pager';

// Moderation queue = the dashboard home: KPI strip, status tabs, search + filters, paginated table.
@Component({
  selector: 'app-queue',
  imports: [FormsModule, RouterLink, TPipe, FDatePipe, DurPipe, Icon, Kpi, Pager],
  templateUrl: './queue.html',
})
export class Queue implements OnInit {
  private api = inject(ApiService);
  private router = inject(Router);
  private i18n = inject(I18n);
  protected state = inject(QueueState);

  reasons = REASONS;
  viewModes = VIEW_MODES;
  statusTabs = ['open', 'closed', '']; // '' = all
  isTable = computed(() => isTableView(this.state.view()));
  cities = signal<City[]>([]);
  items = signal<ReportListItem[]>([]);
  total = signal(0);
  loading = signal(false);
  error = signal('');
  stats = signal<Stats | null>(null);
  statsLoading = signal(true);
  now = Date.now();

  // placeholders shown while the first page loads
  skeletonRows = Array.from({ length: SKELETON_ROWS });
  skeletonWidths = [120, 300, 60, 70, 60, 60, 50];
  showSkeleton = computed(() => this.loading() && this.items().length === 0);

  // Every reload goes through this stream: switchMap cancels the request still in flight
  // when a newer one starts, so a slow answer can never overwrite a fresher one.
  private reload$ = new Subject<void>();
  private search$ = new Subject<string>();

  constructor() {
    this.reload$
      .pipe(
        tap(() => {
          this.loading.set(true);
          this.error.set('');
        }),
        switchMap(() =>
          this.api
            .listReports({
              status: this.state.status(),
              reason: this.state.reason(),
              city: this.state.city(),
              q: this.state.search(),
              page: this.state.page(),
              limit: this.state.limit(),
            })
            .pipe(
              catchError((e) => {
                this.error.set(errorKey(e));
                this.loading.set(false);
                return EMPTY; // keep the stream alive for the next reload
              }),
            ),
        ),
        takeUntilDestroyed(inject(DestroyRef)),
      )
      .subscribe((res) => {
        this.items.set(res.items);
        this.total.set(res.total);
        this.now = Date.now();
        this.loading.set(false);
      });

    // filters changed from outside (right panel quick filters)
    this.state.changed$.pipe(takeUntilDestroyed(inject(DestroyRef))).subscribe(() => this.reload$.next());

    // typing in the search box: wait for a short silence before asking the server
    this.search$
      .pipe(debounceTime(SEARCH_DEBOUNCE_MS), distinctUntilChanged(), takeUntilDestroyed(inject(DestroyRef)))
      .subscribe((q) => {
        this.state.search.set(q);
        this.state.page.set(1);
        this.reload$.next();
      });
  }

  ngOnInit() {
    this.api.listCities().subscribe((c) => this.cities.set(c));
    this.api.getStats(KPI_FETCH_DAYS).subscribe({
      next: (s) => {
        this.stats.set(s);
        this.statsLoading.set(false);
      },
      error: () => this.statsLoading.set(false), // no KPI strip if the stats cannot be loaded
    });
    this.reload$.next();
  }

  // ---- KPI strip ------------------------------------------------------------
  private lastDays = computed(() => this.stats()?.perDay.slice(-KPI_FETCH_DAYS) ?? []);
  private sum = (rows: { received: number; processed: number }[], key: 'received' | 'processed') =>
    rows.reduce((s, r) => s + r[key], 0);
  private trend(key: 'received' | 'processed'): number | null {
    const days = this.lastDays();
    if (days.length < KPI_FETCH_DAYS) return null;
    const previous = this.sum(days.slice(0, KPI_WINDOW_DAYS), key);
    const current = this.sum(days.slice(KPI_WINDOW_DAYS), key);
    return previous === 0 ? null : ((current - previous) / previous) * 100;
  }

  kpis = computed(() => {
    const s = this.stats();
    if (!s) return null;
    const days = this.lastDays();
    const current = days.slice(KPI_WINDOW_DAYS);
    const oldest = s.open.oldestAt ? this.i18n.duration(this.now - new Date(s.open.oldestAt).getTime()) : '';
    return {
      open: String(s.open.count),
      oldest: oldest ? this.i18n.t('kpi.oldest', { age: oldest }) : '',
      received: String(this.sum(current, 'received')),
      receivedDelta: this.trend('received'),
      receivedSeries: days.map((d) => d.received),
      processed: String(this.sum(current, 'processed')),
      processedDelta: this.trend('processed'),
      processedSeries: days.map((d) => d.processed),
      handling: isNull(s.meanHandlingHours) ? this.i18n.t('common.none') : this.i18n.duration(s.meanHandlingHours * HOUR_MS),
      handlingSeries: days.map((d) => d.meanHandlingHours),
    };
  });

  // ---- actions ----------------------------------------------------------------
  setStatus(status: string) {
    this.state.status.set(status);
    this.resetAndReload();
  }

  onFilter(field: 'reason' | 'city', value: string) {
    this.state[field].set(value);
    this.resetAndReload();
  }

  onSearch(value: string) {
    this.search$.next(value);
  }

  clearFilters() {
    this.state.clearFilters();
    this.reload$.next();
  }

  goTo(page: number) {
    this.state.page.set(page);
    this.reload$.next();
  }

  // text of the link of a row / card: open reports are reviewed, closed ones only viewed
  linkKey(r: ReportListItem) {
    return isOpen(r) ? 'queue.review' : 'queue.view';
  }

  viewIcon(view: ViewMode) {
    return isTableView(view) ? 'table' : 'grid';
  }

  setView(view: ViewMode) {
    this.state.setView(view);
  }

  setLimit(limit: number) {
    this.state.limit.set(limit);
    this.resetAndReload();
  }

  open(id: string) {
    this.router.navigate(['/reports', id]);
  }

  // open report: how long it has been waiting; closed report: how long it took
  elapsed(r: ReportListItem): number {
    const end = isClosed(r) && r.closedAt ? new Date(r.closedAt).getTime() : this.now;
    return end - new Date(r.createdAt).getTime();
  }

  private resetAndReload() {
    this.state.page.set(1); // a filter change always goes back to the first page
    this.reload$.next();
  }
}
