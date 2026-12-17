import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import request from 'supertest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { Express } from 'express';
import { User } from '../src/models/User';
import { Role } from '../src/types';

export const PASSWORD = process.env.TEST_PASSWORD as string; // set by tests/setupEnv.ts
let mongod: MongoMemoryServer;

// Each test file gets its own throw-away in-memory MongoDB.
export async function connectTestDb() {
  mongod = await MongoMemoryServer.create();
  await mongoose.connect(mongod.getUri());
}

export async function clearDb() {
  const collections = Object.values(mongoose.connection.collections);
  await Promise.all(collections.map((c) => c.deleteMany({})));
}

export async function disconnectTestDb() {
  await mongoose.disconnect();
  await mongod.stop();
}

export async function createUser(role: Role, email = `${role}@test.dev`) {
  return User.create({ email, role, passwordHash: await bcrypt.hash(PASSWORD, 4) });
}

// Logs in through the real endpoint and returns the Authorization header value.
export async function loginAs(app: Express, email: string) {
  const res = await request(app).post('/api/auth/login').send({ email, password: PASSWORD });
  return `Bearer ${res.body.token}`;
}
