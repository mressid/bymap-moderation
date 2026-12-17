import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Action, AuditEntry, City, Page, ReportDetail, ReportListItem, Stats } from './models';

export interface ReportFilters {
  status: string;
  reason: string;
  city: string;
  q: string;
  page: number;
  limit: number;
}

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

  getStats(days: number) {
    return this.http.get<Stats>('/api/stats', { params: { days } });
  }

  listAuditLogs(page: number, limit: number) {
    return this.http.get<Page<AuditEntry>>('/api/audit-logs', { params: { page, limit } });
  }
}
