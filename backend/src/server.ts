import mongoose from 'mongoose';
import { createApp } from './app';
import { config } from './config';

async function main() {
  if (!config.jwtSecret) throw new Error('JWT_SECRET is required (see .env.example)');
  await mongoose.connect(config.mongoUri);
  createApp().listen(config.port, () => console.log(`API on :${config.port}`));
}
main().catch((e) => { console.error(e); process.exit(1); });
