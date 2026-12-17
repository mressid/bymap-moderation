import express from 'express';
import './models'; // registers all models (needed by populate)
import { authRouter } from './routes/auth';
import { auditLogsRouter } from './routes/auditLogs';
import { reportsRouter } from './routes/reports';
import { citiesRouter } from './routes/cities';
import { statsRouter } from './routes/stats';
import { errorHandler } from './middleware/errors';

export function createApp() {
  const app = express();
  app.use(express.json());
  app.get('/api/health', (_req, res) => res.json({ ok: true }));
  app.use('/api/auth', authRouter);
  app.use('/api/reports', reportsRouter);
  app.use('/api/cities', citiesRouter);
  app.use('/api/stats', statsRouter);
  app.use('/api/audit-logs', auditLogsRouter);
  app.use(errorHandler); // must stay last
  return app;
}
