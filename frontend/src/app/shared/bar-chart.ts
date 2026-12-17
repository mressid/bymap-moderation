import { Component, computed, input } from '@angular/core';

export interface BarPoint {
  label: string;
  a: number;
  b: number;
}

const W = 760;
const H = 220;
const LEFT = 30;
const BOTTOM = 22;
const TOP = 10;

// Grouped bars (two values per day) drawn in SVG. Hovering a bar shows the exact value (<title>).
@Component({
  selector: 'app-bar-chart',
  template: `
    <svg [attr.viewBox]="'0 0 ' + w + ' ' + h" class="bar-chart" role="img">
      @for (g of grid(); track g.y) {
        <line [attr.x1]="left" [attr.x2]="w" [attr.y1]="g.y" [attr.y2]="g.y" class="grid" />
        <text [attr.x]="left - 6" [attr.y]="g.y + 4" class="tick" text-anchor="end">{{ g.value }}</text>
      }
      @for (b of bars(); track b.label) {
        <rect [attr.x]="b.xa" [attr.y]="b.ya" [attr.width]="b.bw" [attr.height]="b.ha" rx="2" class="bar-a">
          <title>{{ b.label }}: {{ b.a }} ({{ labelA() }})</title>
        </rect>
        <rect [attr.x]="b.xb" [attr.y]="b.yb" [attr.width]="b.bw" [attr.height]="b.hb" rx="2" class="bar-b">
          <title>{{ b.label }}: {{ b.b }} ({{ labelB() }})</title>
        </rect>
        @if (b.showLabel) {
          <text [attr.x]="b.cx" [attr.y]="h - 6" class="tick" text-anchor="middle">{{ b.label }}</text>
        }
      }
    </svg>
  `,
  styles: `
    :host { display: block; }
    .bar-chart { width: 100%; height: auto; }
    .grid { stroke: var(--border); stroke-width: 1; }
    .tick { fill: var(--text-muted); font-size: 11px; }
    .bar-a { fill: var(--chart-a); }
    .bar-b { fill: var(--chart-b); }
  `,
})
export class BarChart {
  points = input.required<BarPoint[]>();
  labelA = input('');
  labelB = input('');
  w = W;
  h = H;
  left = LEFT;

  private max = computed(() => {
    const m = Math.max(1, ...this.points().flatMap((p) => [p.a, p.b]));
    return m <= 4 ? 4 : Math.ceil(m / 4) * 4; // round up so the 4 grid lines have whole numbers
  });

  grid = computed(() =>
    [0, 1, 2, 3, 4].map((i) => ({
      value: (this.max() / 4) * i,
      y: H - BOTTOM - (i / 4) * (H - BOTTOM - TOP),
    })),
  );

  bars = computed(() => {
    const pts = this.points();
    const slot = (W - LEFT) / Math.max(1, pts.length);
    const bw = Math.max(2, Math.min(14, slot * 0.36));
    const plotH = H - BOTTOM - TOP;
    const every = Math.ceil(pts.length / 8); // about 8 labels on the x axis
    return pts.map((p, i) => {
      const cx = LEFT + slot * i + slot / 2;
      const ha = (p.a / this.max()) * plotH;
      const hb = (p.b / this.max()) * plotH;
      return {
        ...p,
        cx,
        bw,
        xa: cx - bw - 1,
        xb: cx + 1,
        ha,
        hb,
        ya: H - BOTTOM - ha,
        yb: H - BOTTOM - hb,
        showLabel: i % every === 0,
      };
    });
  });
}
