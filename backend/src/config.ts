import path from 'path';
import dotenv from 'dotenv';
import { DEFAULT_JWT_EXPIRES_IN } from './constants';

// The .env lives at the repo root (one level above backend/). Real env variables
// (Docker, CI, tests) always win: dotenv never overrides them.
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

export const config = {
  port: Number(process.env.PORT ?? 3000),
  mongoUri: process.env.MONGO_URI ?? 'mongodb://localhost:27017/bymap_moderation',
  jwtSecret: process.env.JWT_SECRET ?? '',
  // password given to every demo account by `npm run seed` (see .env.example)
  seedDemoPassword: process.env.SEED_DEMO_PASSWORD ?? '',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN ?? DEFAULT_JWT_EXPIRES_IN,
};
