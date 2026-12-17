import { NextFunction, Request, Response } from 'express';
import { Role } from '../models/User';

// Use after requireAuth. Authenticated but wrong role => 403.
export const requireRole =
  (...allowed: Role[]) =>
  (req: Request, res: Response, next: NextFunction) => {
    if (!req.user || !allowed.includes(req.user.role)) {
      return res.status(403).json({ error: 'Forbidden: insufficient role' });
    }
    next();
  };
