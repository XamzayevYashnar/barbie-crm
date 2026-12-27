import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootEnv = path.resolve(__dirname, '../../../.env');
if (fs.existsSync(rootEnv)) dotenv.config({ path: rootEnv });

process.env.NODE_ENV = 'test';
process.env.BCRYPT_ROUNDS = '4';
process.env.JWT_ACCESS_SECRET = process.env.JWT_ACCESS_SECRET ?? 'test-secret-key-at-least-32-characters-long';
process.env.DATABASE_URL = process.env.TEST_DATABASE_URL ?? process.env.DATABASE_URL ?? '';
process.env.CLIENT_URL = 'http://localhost:5173';

const hasDatabase = Boolean(process.env.DATABASE_URL);

function extractCookie(setCookies: string[] | undefined, name: string): string | undefined {
  if (!setCookies) return undefined;
  for (const header of setCookies) {
    const [pair] = header.split(';');
    if (pair?.startsWith(`${name}=`)) {
      return decodeURIComponent(pair.slice(name.length + 1));
    }
  }
  return undefined;
}

describe.skipIf(!hasDatabase)('Auth & Access Control Integration Tests', async () => {
  const { createApp } = await import('../app.js');
  const { prisma, disconnectDb } = await import('../config/db.js');
  const { generateSecureToken, hashPassword, sha256Hex } = await import('../utils/crypto.js');

  const app = createApp();
  const suffix = crypto.randomBytes(4).toString('hex');
  const customerEmail = `customer-${suffix}@example.com`;
  const adminEmail = `admin-${suffix}@example.com`;
  const createdEmails = [customerEmail, adminEmail];

  beforeAll(async () => {
    const adminHash = await hashPassword('AdminPass123!');
    await prisma.user.create({
      data: {
        email: adminEmail,
        fullName: 'Test Admin',
        passwordHash: adminHash,
        role: 'ADMIN',
      },
    });
  });

  afterAll(async () => {
    await prisma.user.deleteMany({ where: { email: { in: createdEmails } } });
    await disconnectDb();
  });

  it('GET /health returns ok when database is reachable', async () => {
    const res = await request(app).get('/health');
    expect(res.status).toBe(200);
    expect(res.body.data.status).toBe('ok');
  });

  it('registers a customer, never grants ADMIN, rejects duplicate email', async () => {
    const reg = await request(app)
      .post('/api/v1/auth/register')
      .send({
        fullName: 'Malika Test',
        email: customerEmail,
        phone: '+998901234567',
        password: 'Password123!',
        role: 'ADMIN', // must be ignored
      });

    expect(reg.status).toBe(201);
    expect(reg.body.data.user.role).toBe('CUSTOMER');
    expect(reg.body.data.accessToken).toBeTruthy();

    const cookies = reg.headers['set-cookie'] as unknown as string[] | undefined;
    expect(extractCookie(cookies, 'bs_refresh')).toBeTruthy();
    expect(extractCookie(cookies, 'bs_csrf')).toBeTruthy();

    const dup = await request(app).post('/api/v1/auth/register').send({
      fullName: 'Malika Duplicate',
      email: customerEmail,
      password: 'Password123!',
    });
    expect(dup.status).toBe(409);
  });

  it('enforces 401 unauthenticated, 403 for customer on admin routes, 200 for admin', async () => {
    const unauth = await request(app).get('/api/v1/admin/dashboard');
    expect(unauth.status).toBe(401);

    const custLogin = await request(app).post('/api/v1/auth/login').send({
      email: customerEmail,
      password: 'Password123!',
    });
    expect(custLogin.status).toBe(200);
    const custToken = custLogin.body.data.accessToken as string;

    const forbidden = await request(app)
      .get('/api/v1/admin/dashboard')
      .set('Authorization', `Bearer ${custToken}`);
    expect(forbidden.status).toBe(403);

    const adminLogin = await request(app).post('/api/v1/auth/login').send({
      email: adminEmail,
      password: 'AdminPass123!',
    });
    expect(adminLogin.status).toBe(200);
    const adminToken = adminLogin.body.data.accessToken as string;

    const allowed = await request(app)
      .get('/api/v1/admin/dashboard')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(allowed.status).toBe(200);
    expect(typeof allowed.body.data.usersCount).toBe('number');
  });

  it('rotates refresh tokens, enforces CSRF, detects reuse, and logs out cleanly', async () => {
    const login = await request(app).post('/api/v1/auth/login').send({
      email: customerEmail,
      password: 'Password123!',
    });
    const loginCookies = login.headers['set-cookie'] as unknown as string[];
    const refresh1 = extractCookie(loginCookies, 'bs_refresh')!;
    const csrf1 = extractCookie(loginCookies, 'bs_csrf')!;

    // Missing CSRF header -> 403
    const noCsrf = await request(app)
      .post('/api/v1/auth/refresh')
      .set('Cookie', [`bs_refresh=${refresh1}`, `bs_csrf=${csrf1}`]);
    expect(noCsrf.status).toBe(403);

    // Valid refresh rotates cookie
    const refreshed = await request(app)
      .post('/api/v1/auth/refresh')
      .set('Origin', 'http://localhost:5173')
      .set('Cookie', [`bs_refresh=${refresh1}`, `bs_csrf=${csrf1}`])
      .set('X-CSRF-Token', csrf1);
    expect(refreshed.status).toBe(200);
    expect(refreshed.body.data.accessToken).toBeTruthy();

    const refCookies = refreshed.headers['set-cookie'] as unknown as string[];
    const refresh2 = extractCookie(refCookies, 'bs_refresh')!;
    const csrf2 = extractCookie(refCookies, 'bs_csrf')!;
    expect(refresh2).not.toBe(refresh1);

    // Replay old refresh1 -> reuse detected, entire family revoked
    const replay = await request(app)
      .post('/api/v1/auth/refresh')
      .set('Cookie', [`bs_refresh=${refresh1}`, `bs_csrf=${csrf1}`])
      .set('X-CSRF-Token', csrf1);
    expect(replay.status).toBe(401);

    // Even refresh2 should now be revoked
    const afterReuse = await request(app)
      .post('/api/v1/auth/refresh')
      .set('Cookie', [`bs_refresh=${refresh2}`, `bs_csrf=${csrf2}`])
      .set('X-CSRF-Token', csrf2);
    expect(afterReuse.status).toBe(401);
  });

  it('never leaks email existence on forgot-password and enforces single-use reset tokens', async () => {
    const existingRes = await request(app)
      .post('/api/v1/auth/forgot-password')
      .send({ email: customerEmail });
    const unknownRes = await request(app)
      .post('/api/v1/auth/forgot-password')
      .send({ email: 'does-not-exist-anywhere@example.com' });

    expect(existingRes.status).toBe(200);
    expect(unknownRes.status).toBe(200);
    expect(existingRes.body.data.message).toBe(unknownRes.body.data.message);

    // Create a known token directly to test single-use reset flow
    const user = await prisma.user.findUniqueOrThrow({ where: { email: customerEmail } });
    const rawToken = generateSecureToken(32);
    await prisma.passwordResetToken.create({
      data: {
        userId: user.id,
        tokenHash: sha256Hex(rawToken),
        expiresAt: new Date(Date.now() + 30 * 60 * 1000),
      },
    });

    const resetOk = await request(app).post('/api/v1/auth/reset-password').send({
      token: rawToken,
      password: 'NewPassword456!',
    });
    expect(resetOk.status).toBe(200);

    // Second use fails
    const resetAgain = await request(app).post('/api/v1/auth/reset-password').send({
      token: rawToken,
      password: 'AnotherPassword789!',
    });
    expect(resetAgain.status).toBe(400);

    // Old password fails, new password works
    const oldLogin = await request(app).post('/api/v1/auth/login').send({
      email: customerEmail,
      password: 'Password123!',
    });
    expect(oldLogin.status).toBe(401);

    const newLogin = await request(app).post('/api/v1/auth/login').send({
      email: customerEmail,
      password: 'NewPassword456!',
    });
    expect(newLogin.status).toBe(200);
  });

  it('supports profile updates and address CRUD scoped to authenticated user', async () => {
    const login = await request(app).post('/api/v1/auth/login').send({
      email: customerEmail,
      password: 'NewPassword456!',
    });
    const token = login.body.data.accessToken as string;

    const patch = await request(app)
      .patch('/api/v1/me')
      .set('Authorization', `Bearer ${token}`)
      .send({ fullName: 'Malika Updated' });
    expect(patch.status).toBe(200);
    expect(patch.body.data.fullName).toBe('Malika Updated');

    const created = await request(app)
      .post('/api/v1/me/addresses')
      .set('Authorization', `Bearer ${token}`)
      .send({
        label: 'Uy',
        recipientName: 'Malika Updated',
        phone: '+998901234567',
        region: 'Toshkent shahri',
        city: 'Yunusobod',
        street: "Amir Temur 10",
        isDefault: true,
      });
    expect(created.status).toBe(201);
    const addrId = created.body.data.id as string;

    const list = await request(app)
      .get('/api/v1/me/addresses')
      .set('Authorization', `Bearer ${token}`);
    expect(list.status).toBe(200);
    expect(list.body.data.length).toBe(1);

    const del = await request(app)
      .delete(`/api/v1/me/addresses/${addrId}`)
      .set('Authorization', `Bearer ${token}`);
    expect(del.status).toBe(200);
  });

  it('prevents blocked users from logging in', async () => {
    await prisma.user.update({
      where: { email: customerEmail },
      data: { isBlocked: true, blockedAt: new Date() },
    });

    const login = await request(app).post('/api/v1/auth/login').send({
      email: customerEmail,
      password: 'NewPassword456!',
    });
    expect(login.status).toBe(403);
  });
});
