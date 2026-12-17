import { Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router } from '@angular/router';
import { filter } from 'rxjs';
import { ApiService } from '../core/api.service';
import { CLOCK_TIMEZONE, DECISION_ACTIONS, KPI_FETCH_DAYS, RAIL_QUICK_REASONS, SECOND_MS } from '../core/constants';
import { I18n, TPipe } from '../core/i18n';
import { QueueState } from '../core/queue-state';
import { Stats } from '../core/types';
import { Icon } from './icon';

// Right-hand panel of the dashboard. Real widgets (clock, today, workload by city, quick filters,
// decision guide) use data that already exists; the two dashed cards are features not built yet.
@Component({
  selector: 'app-right-rail',
  imports: [Icon, TPipe],
  templateUrl: './right-rail.html',
  host: { class: 'rail' },
})
export class RightRail implements OnInit {
  private api = inject(ApiService);
  private router = inject(Router);
  private i18n = inject(I18n);
  private queue = inject(QueueState);

  stats = signal<Stats | null>(null);
  now = signal(new Date());

  quickReasons = RAIL_QUICK_REASONS;
  guideActions = DECISION_ACTIONS.map((a) => a.action);
  days = KPI_FETCH_DAYS;

  today = computed(() => this.stats()?.perDay.at(-1) ?? null);
  cities = computed(() => this.stats()?.perCity ?? []);
  maxCity = computed(() => Math.max(1, ...this.cities().flatMap((c) => [c.received, c.processed])));

  // Tunis time, in the language of the interface
  time = computed(() => new Intl.DateTimeFormat(this.i18n.lang(), { timeZone: CLOCK_TIMEZONE, hour: '2-digit', minute: '2-digit' }).format(this.now()));
  seconds = computed(() => String(this.now().getSeconds()).padStart(2, '0')); // same in every time zone
  date = computed(() =>
    new Intl.DateTimeFormat(this.i18n.lang(), { timeZone: CLOCK_TIMEZONE, weekday: 'long', day: 'numeric', month: 'long' }).format(this.now()),
  );

  constructor() {
    const timer = setInterval(() => this.now.set(new Date()), SECOND_MS);
    inject(DestroyRef).onDestroy(() => clearInterval(timer));
    // refresh the figures after every navigation (e.g. after a decision); answers are cached, so this is cheap
    this.router.events
      .pipe(
        filter((e) => e instanceof NavigationEnd),
        takeUntilDestroyed(),
      )
      .subscribe(() => this.load());
  }

  ngOnInit() {
    this.load();
  }

  pct(n: number) {
    return `${(n / this.maxCity()) * 100}%`;
  }

  // jump to the queue showing the open reports of one reason ('' = all)
  quick(reason: string) {
    this.queue.applyQuickFilter(reason);
    this.router.navigate(['/queue']);
  }

  private load() {
    this.api.getStats(KPI_FETCH_DAYS).subscribe({ next: (s) => this.stats.set(s), error: () => {} });
  }
}
