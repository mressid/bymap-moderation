import express from 'express';
import { authRouter } from './routes/auth';
import { auditLogsRouter } from './routes/auditLogs';
import { errorHandler } from './middleware/errors';

// TODO (next steps): /api/reports, /api/stats
export function createApp() {
  const app = express();
  app.use(express.json());
  app.get('/api/health', (_req, res) => res.json({ ok: true }));
  app.use('/api/auth', authRouter);
  app.use('/api/audit-logs', auditLogsRouter);
  app.use(errorHandler); // must stay last
  return app;
}
