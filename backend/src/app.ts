import express from 'express';
// TODO: mount routers: /api/auth, /api/reports, /api/audit-logs, /api/stats, /api/users
export function createApp() {
  const app = express();
  app.use(express.json());
  app.get('/api/health', (_req, res) => res.json({ ok: true }));
  return app;
}
