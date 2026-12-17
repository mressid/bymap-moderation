import mongoose from 'mongoose';
import request from 'supertest';
import { createApp } from '../src/app';

describe('health', () => {
  it('GET /api/health returns ok', async () => {
    const res = await request(createApp()).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.ok).toBe(true);
  });
});

describe('app bootstrap', () => {
  // Regression: populate('zone') crashed in production because only the app
  // was imported, not every model. This file imports nothing but createApp.
  it('registers every model so populate() works', () => {
    expect(mongoose.modelNames().sort()).toEqual(['AuditLog', 'Campaign', 'City', 'Notification', 'Post', 'Report', 'User', 'Zone']);
  });
});
