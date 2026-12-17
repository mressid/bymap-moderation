import request from 'supertest';
import { createApp } from '../src/app';
import { AuditLog } from '../src/models/AuditLog';
import { clearDb, connectTestDb, createUser, disconnectTestDb, loginAs, PASSWORD } from './helpers';

const app = createApp();

beforeAll(connectTestDb);
afterAll(disconnectTestDb);
beforeEach(clearDb);

describe('POST /api/auth/login', () => {
  it('returns a token for valid staff credentials and logs the login', async () => {
    const mod = await createUser('moderator');
    const res = await request(app).post('/api/auth/login').send({ email: mod.email, password: PASSWORD });

    expect(res.status).toBe(200);
    expect(res.body.token).toEqual(expect.any(String));
    expect(res.body.user).toMatchObject({ email: mod.email, role: 'moderator' });
    expect(res.body.user.passwordHash).toBeUndefined();
    expect(await AuditLog.countDocuments({ action: 'auth.login' })).toBe(1);
  });

  it('rejects a wrong password and an unknown email with the same 401', async () => {
    const mod = await createUser('moderator');
    const wrongPwd = await request(app).post('/api/auth/login').send({ email: mod.email, password: 'nope' });
    const unknown = await request(app).post('/api/auth/login').send({ email: 'x@test.dev', password: PASSWORD });

    expect(wrongPwd.status).toBe(401);
    expect(unknown.status).toBe(401);
    expect(unknown.body).toEqual(wrongPwd.body);
  });

  it('rejects malformed input with 400 (zod validation)', async () => {
    const res = await request(app).post('/api/auth/login').send({ email: 'not-an-email' });
    expect(res.status).toBe(400);
  });

  it('refuses plain users (no console access)', async () => {
    const user = await createUser('user');
    const res = await request(app).post('/api/auth/login').send({ email: user.email, password: PASSWORD });
    expect(res.status).toBe(403);
  });
});

describe('permissions on GET /api/audit-logs', () => {
  it('unauthenticated -> 401', async () => {
    expect((await request(app).get('/api/audit-logs')).status).toBe(401);
  });

  it('garbage token -> 401', async () => {
    const res = await request(app).get('/api/audit-logs').set('Authorization', 'Bearer not.a.jwt');
    expect(res.status).toBe(401);
  });

  it('moderator -> 403', async () => {
    const mod = await createUser('moderator');
    const res = await request(app).get('/api/audit-logs').set('Authorization', await loginAs(app, mod.email));
    expect(res.status).toBe(403);
  });

  it('admin -> 200 with the paginated log', async () => {
    const admin = await createUser('admin');
    const res = await request(app).get('/api/audit-logs').set('Authorization', await loginAs(app, admin.email));
    expect(res.status).toBe(200);
    expect(res.body.total).toBe(1); // the admin's own login
    expect(res.body.items[0].action).toBe('auth.login');
  });
});

describe('audit log is append-only', () => {
  it.each(['put', 'patch', 'delete', 'post'] as const)('%s is not allowed, even for an admin', async (method) => {
    const admin = await createUser('admin');
    const res = await request(app)[method]('/api/audit-logs').set('Authorization', await loginAs(app, admin.email));
    expect(res.status).toBe(405);
  });
});
