import { Component, computed, input } from '@angular/core';
import { isNotNull } from '../core/predicates';

const W = 120;
const H = 36;
const PAD = 3;

// Small trend line with a soft area under it. Plain SVG, no chart library.
// A null value means "no data that day": the line just skips it.
@Component({
  selector: 'app-sparkline',
  template: `
    <svg [attr.viewBox]="'0 0 ' + w + ' ' + h" preserveAspectRatio="none" class="spark" aria-hidden="true">
      @if (area()) {
        <path [attr.d]="area()" class="spark-area" />
      }
      <path [attr.d]="line()" class="spark-line" fill="none" vector-effect="non-scaling-stroke" />
    </svg>
  `,
  styles: `
    :host { display: block; }
    .spark { width: 100%; height: 36px; overflow: visible; }
    .spark-line { stroke: var(--accent); stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }
    .spark-area { fill: var(--accent-soft); stroke: none; }
  `,
})
export class Sparkline {
  values = input.required<(number | null)[]>();
  w = W;
  h = H;

  private points = computed(() => {
    const v = this.values();
    const nums = v.filter(isNotNull);
    if (nums.length < 2) return [];
    const max = Math.max(...nums);
    const min = Math.min(...nums);
    const range = max - min || 1;
    return v
      .map((y, i) => ({ y, x: (i / (v.length - 1)) * W }))
      .filter((p): p is { x: number; y: number } => isNotNull(p.y))
      .map((p) => ({ x: p.x, y: H - PAD - ((p.y - min) / range) * (H - 2 * PAD) }));
  });

  line = computed(() => this.points().map((p, i) => `${i ? 'L' : 'M'}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' '));

  area = computed(() => {
    const pts = this.points();
    if (!pts.length) return '';
    return `${this.line()} L${pts[pts.length - 1].x.toFixed(1)},${H} L${pts[0].x.toFixed(1)},${H} Z`;
  });
}
