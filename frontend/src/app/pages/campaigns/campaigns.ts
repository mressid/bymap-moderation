import { Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { EMPTY, Subject, catchError, of, switchMap, tap } from 'rxjs';
import { ApiService } from '../../core/api.service';
import { CAMPAIGN_CONTROL_PERCENT, CAMPAIGN_MAX_PER_DAY, CAMPAIGN_MESSAGE_MAX, CAMPAIGN_NAME_MAX, CAMPAIGN_SEED_MAX, CAMPAIGN_QUIET_FROM, CAMPAIGN_QUIET_TO, CLOCK_TIMEZONE, DEFAULT_PAGE_SIZE } from '../../core/constants';
import { errorKey } from '../../core/errors';
import { FDatePipe, I18n, TPipe } from '../../core/i18n';
import { Campaign, CampaignTarget, CampaignTargetType, City, SendPlan, Zone } from '../../core/types';
import { Icon } from '../../shared/icon';
import { Pager } from '../../shared/pager';

// A short random text used as the seed of the control group.
function newSeed(): string {
  return Array.from(crypto.getRandomValues(new Uint8Array(4)), (b) => b.toString(16).padStart(2, '0')).join('');
}

// Notification campaigns (admin only). Everything is a simulation: the page plans the sends
// (audience, quiet hours, 2 per user per 24 h) and stores them, but nothing is ever sent.
@Component({
  selector: 'app-campaigns',
  imports: [FormsModule, TPipe, FDatePipe, Pager, Icon],
  templateUrl: './campaigns.html',
})
export class CampaignsPage implements OnInit {
  private api = inject(ApiService);
  private i18n = inject(I18n);

  // rules and limits shown to the user
  nameMax = CAMPAIGN_NAME_MAX;
  messageMax = CAMPAIGN_MESSAGE_MAX;
  seedMax = CAMPAIGN_SEED_MAX;
  controlPercent = CAMPAIGN_CONTROL_PERCENT;
  rules = { from: CAMPAIGN_QUIET_FROM, to: CAMPAIGN_QUIET_TO, max: CAMPAIGN_MAX_PER_DAY };
  tz = CLOCK_TIMEZONE;

  cities = signal<City[]>([]);
  zones = signal<Zone[]>([]);

  // form
  name = signal('');
  message = signal('');
  targetType = signal<CampaignTargetType>('all');
  cityId = signal('');
  zoneId = signal('');
  startMode = signal<'now' | 'at'>('now');
  startLocal = signal(''); // value of the <input type="datetime-local">, in the browser's time
  controlGroup = signal(true); // keep 10% of the audience out of the sending
  seed = signal(newSeed()); // makes the choice of that 10% repeatable: same seed, same group

  // send plan (live preview)
  plan = signal<SendPlan | null>(null);
  planLoading = signal(false);
  planErrorKey = signal('');
  maxSlot = computed(() => Math.max(1, ...(this.plan()?.slots ?? []).map((s) => s.count)));

  // saving
  creating = signal(false);
  created = signal(false);
  createErrorKey = signal('');

  // history
  history = signal<Campaign[]>([]);
  total = signal(0);
  page = signal(1);
  limit = signal(DEFAULT_PAGE_SIZE);

  target = computed<CampaignTarget>(() => {
    const type = this.targetType();
    if (type === 'city') return { type, id: this.cityId() };
    if (type === 'zone') return { type, id: this.zoneId() };
    return { type };
  });
  targetReady = computed(() => this.targetType() === 'all' || !!this.target().id);
  startAt = computed(() => (this.startMode() === 'at' && this.startLocal() ? new Date(this.startLocal()).toISOString() : undefined));
  canCreate = computed(() => this.targetReady() && !!this.name().trim() && !!this.message().trim() && (this.plan()?.audience ?? 0) > 0 && !this.creating());

  // Every change of the audience or of the start time asks for a new plan; switchMap drops an older answer.
  private preview$ = new Subject<void>();

  constructor() {
    this.preview$
      .pipe(
        tap(() => {
          this.planErrorKey.set('');
          this.planLoading.set(this.targetReady());
        }),
        switchMap(() =>
          this.targetReady()
            ? this.api.previewCampaign({ target: this.target(), startAt: this.startAt(), controlGroup: this.controlGroup(), seed: this.seed().trim() || undefined }).pipe(
                catchError((e) => {
                  this.planErrorKey.set(errorKey(e));
                  this.planLoading.set(false);
                  return EMPTY;
                }),
              )
            : of(null),
        ),
        takeUntilDestroyed(inject(DestroyRef)),
      )
      .subscribe((plan) => {
        this.plan.set(plan);
        this.planLoading.set(false);
      });
  }

  ngOnInit() {
    this.api.listCities().subscribe((c) => this.cities.set(c));
    this.api.listZones().subscribe((z) => this.zones.set(z));
    this.loadHistory();
    this.refresh();
  }

  refresh() {
    this.created.set(false);
    this.preview$.next();
  }

  newSeed() {
    this.seed.set(newSeed());
    this.refresh();
  }

  setTargetType(type: CampaignTargetType) {
    this.targetType.set(type);
    this.refresh();
  }

  create() {
    if (!this.canCreate()) return;
    this.creating.set(true);
    this.createErrorKey.set('');
    this.api
      .createCampaign({ name: this.name().trim(), message: this.message().trim(), target: this.target(), startAt: this.startAt(), controlGroup: this.controlGroup(), seed: this.seed().trim() || undefined })
      .subscribe({
      next: () => {
        this.creating.set(false);
        this.name.set('');
        this.message.set('');
        this.seed.set(newSeed()); // the next campaign gets its own group
        this.loadHistory(1);
        this.preview$.next(); // the new campaign now counts in the 2-per-24h limit: show the updated plan
        this.created.set(true);
      },
      error: (e) => {
        this.creating.set(false);
        this.createErrorKey.set(errorKey(e));
      },
    });
  }

  loadHistory(page = this.page()) {
    this.page.set(page);
    this.api.listCampaigns(page, this.limit()).subscribe((res) => {
      this.history.set(res.items);
      this.total.set(res.total);
    });
  }

  setLimit(limit: number) {
    this.limit.set(limit);
    this.loadHistory(1);
  }

  targetLabel(c: Campaign): string {
    if (c.target.type === 'all') return this.i18n.t('campaigns.target.all');
    const list: { _id: string; name: string }[] = c.target.type === 'city' ? this.cities() : this.zones();
    return list.find((x) => x._id === c.target.id)?.name ?? this.i18n.t(`campaigns.target.${c.target.type}`);
  }
}
