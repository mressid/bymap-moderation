import { Injectable, signal } from '@angular/core';
import { LOADING_MIN_VISIBLE_MS, LOADING_RESET_MS, LOADING_SHOW_DELAY_MS } from './constants';

// State of the top progress bar. The interceptor calls start()/end() for every HTTP request;
// while at least one is in flight the bar trickles towards 90%, and it jumps to 100% when all are done.
@Injectable({ providedIn: 'root' })
export class LoadingService {
  readonly visible = signal(false);
  readonly progress = signal(0); // 0..100

  private pending = 0;
  private shownAt = 0;
  private showTimer?: ReturnType<typeof setTimeout>;
  private trickleTimer?: ReturnType<typeof setInterval>;

  start() {
    this.pending++;
    if (this.pending === 1 && !this.showTimer) {
      this.showTimer = setTimeout(() => this.show(), LOADING_SHOW_DELAY_MS);
    }
  }

  end() {
    this.pending = Math.max(0, this.pending - 1);
    if (this.pending > 0) return;

    clearTimeout(this.showTimer);
    this.showTimer = undefined;
    if (!this.visible()) return; // it finished before the bar was ever shown

    clearInterval(this.trickleTimer);
    this.progress.set(100);
    const stayFor = Math.max(0, LOADING_MIN_VISIBLE_MS - (Date.now() - this.shownAt));
    setTimeout(() => {
      if (this.pending > 0) return; // a new request started meanwhile: keep the bar
      this.visible.set(false);
      setTimeout(() => !this.visible() && this.progress.set(0), LOADING_RESET_MS); // reset once faded out
    }, stayFor + 150);
  }

  private show() {
    this.showTimer = undefined;
    if (this.pending === 0) return;
    this.shownAt = Date.now();
    this.visible.set(true);
    if (this.progress() === 0 || this.progress() >= 100) this.progress.set(12);
    clearInterval(this.trickleTimer);
    // slow down as it approaches 90%: it never looks "finished" before the answer arrives
    this.trickleTimer = setInterval(() => this.progress.update((p) => p + (90 - p) * 0.12), 200);
  }
}
