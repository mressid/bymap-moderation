import { Component, inject } from '@angular/core';
import { LoadingService } from '../core/loading.service';

// Thin accent-coloured bar fixed at the top of the window (like YouTube / GitHub).
@Component({
  selector: 'app-progress-bar',
  template: `
    <div class="track" [class.on]="loading.visible()" role="progressbar" aria-hidden="true">
      <div class="fill" [style.transform]="'scaleX(' + loading.progress() / 100 + ')'"></div>
    </div>
  `,
  styles: `
    .track { position: fixed; top: 0; left: 0; right: 0; height: 3px; z-index: 1000; pointer-events: none; opacity: 0; transition: opacity 0.3s ease; }
    .track.on { opacity: 1; }
    .fill { height: 100%; width: 100%; transform-origin: left; background: var(--accent); box-shadow: 0 0 8px var(--accent); transition: transform 0.25s ease-out; }
  `,
})
export class ProgressBar {
  protected loading = inject(LoadingService);
}
