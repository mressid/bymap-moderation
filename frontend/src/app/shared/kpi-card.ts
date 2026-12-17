import { Component, input } from '@angular/core';
import { isNull } from '../core/predicates';
import { Icon } from './icon';
import { Sparkline } from './sparkline';

// One figure of the dashboard strip: label, big value, optional trend and sparkline.
@Component({
  selector: 'app-kpi',
  imports: [Sparkline, Icon],
  template: `
    <div class="kpi-label">{{ label() }}</div>
    <div class="kpi-row">
      <div>
        <span class="kpi-value">{{ value() }}</span>
        @if (hasDelta()) {
          <span class="kpi-delta" [class.good]="isGood()" [class.bad]="!isGood()">
            <app-icon [name]="isUp() ? 'arrow-up' : 'arrow-down'" />{{ abs() }}%
          </span>
        }
      </div>
      @if (series()) {
        <app-sparkline class="kpi-spark" [values]="series()!" />
      }
    </div>
    @if (sub()) {
      <div class="kpi-sub">{{ sub() }}</div>
    }
  `,
  host: { class: 'kpi' },
})
export class Kpi {
  label = input.required<string>();
  value = input.required<string>();
  /** change in %, null = hide */
  delta = input<number | null>(null);
  /** is an increase good news? (more processed = good, more open reports = bad) */
  upIsGood = input(true);
  series = input<(number | null)[] | null>(null);
  sub = input('');

  hasDelta = () => !isNull(this.delta());
  isUp = () => (this.delta() ?? 0) >= 0;
  abs = () => Math.abs(Math.round(this.delta() ?? 0));
  isGood = () => this.isUp() === this.upIsGood();
}
