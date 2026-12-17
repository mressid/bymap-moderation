import { NextFunction, Request, Response } from 'express';

// Answers 503 if a request is still not finished after `ms` (a stuck query, for example),
// instead of leaving the browser waiting forever.
export const requestTimeout = (ms: number) => (_req: Request, res: Response, next: NextFunction) => {
  const timer = setTimeout(() => {
    if (!res.headersSent) res.status(503).json({ error: 'Request timed out' });
  }, ms);
  res.on('finish', () => clearTimeout(timer));
  res.on('close', () => clearTimeout(timer));
  next();
};
