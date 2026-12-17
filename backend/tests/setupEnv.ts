import { randomBytes } from 'crypto';
// Loaded by jest before every test file (see jest.config.js).
process.env.JWT_SECRET = 'test-secret-not-for-production';
process.env.JWT_EXPIRES_IN = '1h';
// The tests run on the same MongoDB version as docker-compose (7.x).
process.env.MONGOMS_VERSION = '7.0.14';
// Random password for the test users, generated on every run (nothing hard-coded).
process.env.TEST_PASSWORD = randomBytes(12).toString('hex');
