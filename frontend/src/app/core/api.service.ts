import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Action, AuditEntry, Campaign, CampaignInput, CampaignTarget, City, Page, ReportDetail, ReportFilters, ReportListItem, SendPlan, Stats, Zone } from './types';

// One method per API endpoint. Empty filters are not sent.
@Injectable({ providedIn: 'root' })
export class ApiService {
  private http = inject(HttpClient);

  listReports(f: ReportFilters) {
    let params = new HttpParams().set('page', f.page).set('limit', f.limit);
    if (f.status) params = params.set('status', f.status);
    if (f.reason) params = params.set('reason', f.reason);
    if (f.city) params = params.set('city', f.city);
    if (f.q.trim()) params = params.set('q', f.q.trim());
    return this.http.get<Page<ReportListItem>>('/api/reports', { params });
  }

  getReport(id: string) {
    return this.http.get<ReportDetail>(`/api/reports/${id}`);
  }

  decide(id: string, action: Action, reason: string) {
    return this.http.post(`/api/reports/${id}/decision`, { action, reason });
  }

  listCities() {
    return this.http.get<City[]>('/api/cities');
  }

  listZones() {
    return this.http.get<Zone[]>('/api/zones');
  }

  previewCampaign(target: CampaignTarget, startAt?: string) {
    return this.http.post<SendPlan>('/api/campaigns/preview', { target, ...(startAt && { startAt }) });
  }

  createCampaign(input: CampaignInput) {
    return this.http.post<Campaign>('/api/campaigns', input);
  }

  listCampaigns(page: number, limit: number) {
    return this.http.get<Page<Campaign>>('/api/campaigns', { params: { page, limit } });
  }

  getStats(days: number) {
    return this.http.get<Stats>('/api/stats', { params: { days } });
  }

  listAuditLogs(page: number, limit: number) {
    return this.http.get<Page<AuditEntry>>('/api/audit-logs', { params: { page, limit } });
  }
}
