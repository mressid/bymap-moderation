import express from 'express';
import './models'; // registers all models (needed by populate)
import { authRouter } from './routes/auth';
import { auditLogsRouter } from './routes/auditLogs';
import { reportsRouter } from './routes/reports';
import { campaignsRouter } from './routes/campaigns';
import { citiesRouter } from './routes/cities';
import { zonesRouter } from './routes/zones';
import { statsRouter } from './routes/stats';
import { REQUEST_TIMEOUT_MS } from './constants';
import { errorHandler } from './middleware/errors';
import { requestTimeout } from './middleware/timeout';

export function createApp() {
  const app = express();
  app.use(requestTimeout(REQUEST_TIMEOUT_MS));
  app.use(express.json());
  app.get('/api/health', (_req, res) => res.json({ ok: true }));
  app.use('/api/auth', authRouter);
  app.use('/api/reports', reportsRouter);
  app.use('/api/cities', citiesRouter);
  app.use('/api/zones', zonesRouter);
  app.use('/api/campaigns', campaignsRouter);
  app.use('/api/stats', statsRouter);
  app.use('/api/audit-logs', auditLogsRouter);
  app.use(errorHandler); // must stay last
  return app;
}
