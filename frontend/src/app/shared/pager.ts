import { Component, computed, inject, input, output } from '@angular/core';
import { PAGE_SIZES } from '../core/constants';
import { I18n, TPipe } from '../core/i18n';
import { Icon } from './icon';

// Pagination bar: "1-25 of 140", rows per page, and numbered pages (1 … 4 5 6 … 20).
// The parent owns page and limit and reloads from the server on change.
@Component({
  selector: 'app-pager',
  imports: [Icon, TPipe],
  template: `
    <div class="pager">
      <div class="pager-left">
        <label class="pager-size">
          {{ 'pager.perPage' | t }}
          <select [value]="limit()" (change)="limitChange.emit(+$any($event.target).value)">
            @for (s of sizes; track s) {
              <option [value]="s" [selected]="s === limit()">{{ s }}</option>
            }
          </select>
        </label>
        <span class="pager-range">{{ range() }}</span>
      </div>

      <nav class="pager-pages" aria-label="pagination">
        <button type="button" class="icon-btn" [disabled]="page() <= 1" [attr.aria-label]="'pager.prev' | t" (click)="pageChange.emit(page() - 1)">
          <app-icon name="chevron-left" />
        </button>
        @for (p of pages(); track $index) {
          @if (p === 0) {
            <span class="ellipsis">…</span>
          } @else {
            <button type="button" class="page-btn" [class.current]="p === page()" [attr.aria-current]="p === page() ? 'page' : null" (click)="pageChange.emit(p)">{{ p }}</button>
          }
        }
        <button type="button" class="icon-btn" [disabled]="page() >= totalPages()" [attr.aria-label]="'pager.next' | t" (click)="pageChange.emit(page() + 1)">
          <app-icon name="chevron-right" />
        </button>
      </nav>
    </div>
  `,
})
export class Pager {
  private i18n = inject(I18n);

  page = input.required<number>();
  total = input.required<number>();
  limit = input.required<number>();
  pageChange = output<number>();
  limitChange = output<number>();
  sizes = PAGE_SIZES;

  totalPages = computed(() => Math.max(1, Math.ceil(this.total() / this.limit())));

  range = () => {
    const from = this.total() === 0 ? 0 : (this.page() - 1) * this.limit() + 1;
    const to = Math.min(this.page() * this.limit(), this.total());
    return this.i18n.t('pager.range', { from, to, total: this.total() });
  };

  // Page numbers to show; 0 stands for "…". Always first, last, and the current page ±1.
  pages = computed(() => {
    const last = this.totalPages();
    const cur = this.page();
    const wanted = new Set([1, last, cur - 1, cur, cur + 1].filter((p) => p >= 1 && p <= last));
    const sorted = [...wanted].sort((a, b) => a - b);
    const out: number[] = [];
    sorted.forEach((p, i) => {
      if (i > 0 && p - sorted[i - 1] > 1) out.push(0);
      out.push(p);
    });
    return out;
  });
}
