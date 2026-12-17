import { Component, computed, input, output } from '@angular/core';

// Previous / next buttons. The parent owns the page number.
@Component({
  selector: 'app-pager',
  template: `
    <div class="pager">
      <button type="button" [disabled]="page() <= 1" (click)="pageChange.emit(page() - 1)">Previous</button>
      <span>Page {{ page() }} / {{ pages() }} ({{ total() }} total)</span>
      <button type="button" [disabled]="page() >= pages()" (click)="pageChange.emit(page() + 1)">Next</button>
    </div>
  `,
})
export class Pager {
  page = input.required<number>();
  total = input.required<number>();
  limit = input.required<number>();
  pageChange = output<number>();

  pages = computed(() => Math.max(1, Math.ceil(this.total() / this.limit())));
}
