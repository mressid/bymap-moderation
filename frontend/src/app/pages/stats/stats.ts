import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../core/api.service';
import { Stats } from '../../core/models';

// Statistics: reports received / processed per day and per city, mean handling time.
@Component({
  selector: 'app-stats',
  imports: [FormsModule],
  templateUrl: './stats.html',
})
export class StatsPage implements OnInit {
  private api = inject(ApiService);

  days = signal(30);
  stats = signal<Stats | null>(null);
  error = signal('');

  // biggest daily value, used to scale the bars
  maxPerDay = computed(() => Math.max(1, ...(this.stats()?.perDay.flatMap((d) => [d.received, d.processed]) ?? [1])));

  ngOnInit() {
    this.load();
  }

  load() {
    this.error.set('');
    this.api.getStats(this.days()).subscribe({
      next: (s) => this.stats.set(s),
      error: () => this.error.set('Could not load the statistics.'),
    });
  }

  // 75.6 -> "3 d 3.6 h" would be noisy; a plain number of hours is clearer.
  hours(h: number | null) {
    return h === null ? '–' : `${h} h`;
  }

  width(n: number) {
    return `${(n / this.maxPerDay()) * 100}%`;
  }
}
