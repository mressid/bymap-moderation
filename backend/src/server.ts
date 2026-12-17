import mongoose from 'mongoose';
import { createApp } from './app';
import { config } from './config';
import { MONGO_SERVER_SELECTION_TIMEOUT_MS, MONGO_SOCKET_TIMEOUT_MS } from './constants';

async function main() {
  if (!config.jwtSecret) throw new Error('JWT_SECRET is required (see .env.example)');
  await mongoose.connect(config.mongoUri, {
    serverSelectionTimeoutMS: MONGO_SERVER_SELECTION_TIMEOUT_MS, // fail fast if MongoDB is down
    socketTimeoutMS: MONGO_SOCKET_TIMEOUT_MS,
  });
  createApp().listen(config.port, () => console.log(`API on :${config.port}`));
}
main().catch((e) => { console.error(e); process.exit(1); });
