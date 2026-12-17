import { Component, input } from '@angular/core';

// Inline SVG icons (24x24, stroke style). One file instead of an icon library.
@Component({
  selector: 'app-icon',
  template: `
    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8"
         stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      @switch (name()) {
        @case ('queue') {
          <path d="M22 12h-6l-2 3h-4l-2-3H2" /><path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z" />
        }
        @case ('chart') { <path d="M3 3v18h18" /><path d="m7 15 4-4 3 3 5-6" /> }
        @case ('shield') { <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" /><path d="m9 12 2 2 4-4" /> }
        @case ('search') { <circle cx="11" cy="11" r="7" /><path d="m21 21-4.3-4.3" /> }
        @case ('sun') {
          <circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
        }
        @case ('moon') { <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" /> }
        @case ('globe') { <circle cx="12" cy="12" r="10" /><path d="M2 12h20M12 2a15 15 0 0 1 0 20M12 2a15 15 0 0 0 0 20" /> }
        @case ('logout') { <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" /><path d="m16 17 5-5-5-5M21 12H9" /> }
        @case ('arrow-up') { <path d="m5 12 7-7 7 7M12 19V5" /> }
        @case ('arrow-down') { <path d="m19 12-7 7-7-7M12 5v14" /> }
        @case ('arrow-left') { <path d="m12 19-7-7 7-7M19 12H5" /> }
        @case ('arrow-right') { <path d="m12 5 7 7-7 7M5 12h14" /> }
        @case ('chevron-left') { <path d="m15 18-6-6 6-6" /> }
        @case ('chevron-right') { <path d="m9 18 6-6-6-6" /> }
        @case ('table') { <rect x="3" y="4" width="18" height="16" rx="2" /><path d="M3 10h18M3 15h18" /> }
        @case ('grid') {
          <rect x="3" y="3" width="7" height="7" rx="1.5" /><rect x="14" y="3" width="7" height="7" rx="1.5" /><rect x="3" y="14" width="7" height="7" rx="1.5" /><rect x="14" y="14" width="7" height="7" rx="1.5" />
        }
        @case ('x') { <path d="M18 6 6 18M6 6l12 12" /> }
        @case ('check') { <path d="M20 6 9 17l-5-5" /> }
      }
    </svg>
  `,
  styles: ':host { display: inline-flex; line-height: 0; }',
})
export class Icon {
  name = input.required<string>();
}
