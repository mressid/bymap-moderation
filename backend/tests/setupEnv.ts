import { randomBytes } from 'crypto';
// Loaded by jest before every test file (see jest.config.js).
process.env.JWT_SECRET = 'test-secret-not-for-production';
process.env.JWT_EXPIRES_IN = '1h';
// Random password for the test users, generated on every run (nothing hard-coded).
process.env.TEST_PASSWORD = randomBytes(12).toString('hex');
