// Loaded by jest before every test file (see jest.config.js).
process.env.JWT_SECRET = 'test-secret-not-for-production';
process.env.JWT_EXPIRES_IN = '1h';
