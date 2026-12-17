import express from 'express';
import request from 'supertest';
import { requestTimeout } from '../src/middleware/timeout';

// No database needed: a tiny app with one slow and one fast route.
const app = express();
app.use(requestTimeout(50));
app.get('/slow', (_req, res) => {
  setTimeout(() => !res.headersSent && res.json({ ok: true }), 200);
});
app.get('/fast', (_req, res) => res.json({ ok: true }));

describe('requestTimeout middleware', () => {
  it('answers 503 when the handler takes longer than the limit', async () => {
    const res = await request(app).get('/slow');
    expect(res.status).toBe(503);
    expect(res.body.error).toMatch(/timed out/i);
  });

  it('does not touch a request that finishes in time', async () => {
    const res = await request(app).get('/fast');
    expect(res.status).toBe(200);
    expect(res.body.ok).toBe(true);
  });
});
