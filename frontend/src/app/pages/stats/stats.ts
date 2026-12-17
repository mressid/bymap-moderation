import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../core/api.service';
import { errorKey } from '../../core/errors';
import { I18n, TPipe } from '../../core/i18n';
import { HOUR_MS, STATS_DEFAULT_DAYS, STATS_PERIODS } from '../../core/constants';
import { isNull } from '../../core/predicates';
import { BarPoint, Stats } from '../../core/types';
import { BarChart } from '../../shared/bar-chart';
import { Kpi } from '../../shared/kpi-card';

// Statistics: reports received / processed per day and per city, mean handling time.
@Component({
  selector: 'app-stats',
  imports: [FormsModule, TPipe, Kpi, BarChart],
  templateUrl: './stats.html',
})
export class StatsPage implements OnInit {
  private api = inject(ApiService);
  private i18n = inject(I18n);

  days = signal(STATS_DEFAULT_DAYS);
  periods = STATS_PERIODS;
  stats = signal<Stats | null>(null);
  errorKey = signal('');

  chart = computed<BarPoint[]>(() =>
    (this.stats()?.perDay ?? []).map((d) => ({ label: this.i18n.date(d.date + 'T12:00:00', 'day'), a: d.received, b: d.processed })),
  );
  receivedSeries = computed(() => this.stats()?.perDay.map((d) => d.received) ?? []);
  processedSeries = computed(() => this.stats()?.perDay.map((d) => d.processed) ?? []);
  handlingSeries = computed(() => this.stats()?.perDay.map((d) => d.meanHandlingHours) ?? []);
  maxCity = computed(() => Math.max(1, ...(this.stats()?.perCity.flatMap((c) => [c.received, c.processed]) ?? [1])));

  ngOnInit() {
    this.load();
  }

  setDays(n: number) {
    this.days.set(n);
    this.load();
  }

  private load() {
    this.errorKey.set('');
    this.api.getStats(this.days()).subscribe({
      next: (s) => this.stats.set(s),
      error: (e) => this.errorKey.set(errorKey(e)),
    });
  }

  hours(h: number | null) {
    return isNull(h) ? this.i18n.t('common.none') : this.i18n.duration(h * HOUR_MS);
  }

  pct(n: number) {
    return `${(n / this.maxCity()) * 100}%`;
  }
}
