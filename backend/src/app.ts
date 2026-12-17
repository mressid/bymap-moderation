import express from 'express';
import { authRouter } from './routes/auth';
import { auditLogsRouter } from './routes/auditLogs';
import { reportsRouter } from './routes/reports';
import { citiesRouter } from './routes/cities';
import { errorHandler } from './middleware/errors';

// TODO (next step): /api/stats
export function createApp() {
  const app = express();
  app.use(express.json());
  app.get('/api/health', (_req, res) => res.json({ ok: true }));
  app.use('/api/auth', authRouter);
  app.use('/api/reports', reportsRouter);
  app.use('/api/cities', citiesRouter);
  app.use('/api/audit-logs', auditLogsRouter);
  app.use(errorHandler); // must stay last
  return app;
}
