const express = require('express');
const cookieParser = require('cookie-parser');
const request = require('supertest');
const mongoose = require('mongoose');
const bcrypt = require('bcrypt');
const { MongoMemoryServer } = require('mongodb-memory-server');

const User = require('../src/models/User');
const GuestSession = require('../src/models/GuestSession');
const AuditLog = require('../src/models/AuditLog');
const authRoutes = require('../src/routes/authRoutes');
const guestRoutes = require('../src/routes/guestRoutes');
const { protect, authorize } = require('../src/middlewares/auth');
const { clearRateLimiters, createRateLimiter } = require('../src/middlewares/rateLimiter');

let mongod;
let app;

beforeAll(async () => {
  process.env.JWT_SECRET = 'test-jwt-secret-v2';
  process.env.COOKIE_SECRET = 'test-cookie-secret-v2';
  process.env.DISABLE_RATE_LIMIT = 'false';

  mongod = await MongoMemoryServer.create({
    instance: { launchTimeout: 60000 },
  });
  await mongoose.connect(mongod.getUri(), {
    runtimeAdapters: { os: require('os') },
  });
  await Promise.all([User.syncIndexes(), GuestSession.syncIndexes(), AuditLog.syncIndexes()]);

  app = express();
  app.use(express.json());
  app.use(cookieParser(process.env.COOKIE_SECRET));
  app.use('/api/auth', authRoutes);
  app.use('/api/guest', guestRoutes);
  app.get('/api/test/admin-only', protect, authorize('ADMIN'), (req, res) => {
    res.json({ success: true, role: req.user.role });
  });
  app.get(
    '/api/test/rate-limited',
    createRateLimiter({ name: 'test-bucket', maxPerIdentity: 2, maxPerIp: 2 }),
    (_req, res) => res.json({ success: true })
  );
});

afterAll(async () => {
  await mongoose.disconnect();
  if (mongod) await mongod.stop();
});

beforeEach(async () => {
  clearRateLimiters();
  const collections = await mongoose.connection.db.collections();
  await Promise.all(collections.map((c) => c.deleteMany({})));
});

describe('Fase 2: Auth, Guest Session, Rate Limiting & RBAC', () => {
  test('Student can register (ignores role escalation), rejects duplicate email/NIM and missing NIM', async () => {
    const res = await request(app).post('/api/auth/register').send({
      name: 'Budi Santoso',
      email: 'budi@campus.ac.id',
      student_id: '2401020001',
      password: 'password123',
      role: 'ADMIN', // Attempt privilege escalation
    });

    expect(res.status).toBe(201);
    expect(res.body.data.role).toBe('STUDENT');
    expect(res.body.data.token).toBeTruthy();

    // Missing NIM -> 400
    const missingNim = await request(app).post('/api/auth/register').send({
      name: 'No Nim',
      email: 'nonim@campus.ac.id',
      password: 'password123',
    });
    expect(missingNim.status).toBe(400);

    // Duplicate email -> 409
    const dupEmail = await request(app).post('/api/auth/register').send({
      name: 'Dup Email',
      email: 'budi@campus.ac.id',
      student_id: '2401020999',
      password: 'password123',
    });
    expect(dupEmail.status).toBe(409);

    // Duplicate NIM -> 409
    const dupNim = await request(app).post('/api/auth/register').send({
      name: 'Dup NIM',
      email: 'other@campus.ac.id',
      student_id: '2401020001',
      password: 'password123',
    });
    expect(dupNim.status).toBe(409);
  });

  test('Login validates credentials, checks SUSPENDED status, and supports /me & /logout', async () => {
    const hashed = await bcrypt.hash('secret123', 10);
    await User.create({
      name: 'Mahasiswa',
      email: 'mhs@campus.ac.id',
      student_id: '2401020111',
      password: hashed,
      role: 'STUDENT',
    });

    const bad = await request(app).post('/api/auth/login').send({
      email: 'mhs@campus.ac.id',
      password: 'wrong',
    });
    expect(bad.status).toBe(401);

    const ok = await request(app).post('/api/auth/login').send({
      email: 'mhs@campus.ac.id',
      password: 'secret123',
    });
    expect(ok.status).toBe(200);
    const token = ok.body.data.token;

    const me = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${token}`);
    expect(me.status).toBe(200);
    expect(me.body.data.email).toBe('mhs@campus.ac.id');

    const out = await request(app).post('/api/auth/logout').set('Authorization', `Bearer ${token}`);
    expect(out.status).toBe(200);

    await User.updateOne({ email: 'mhs@campus.ac.id' }, { status: 'SUSPENDED' });
    const suspended = await request(app).post('/api/auth/login').send({
      email: 'mhs@campus.ac.id',
      password: 'secret123',
    });
    expect(suspended.status).toBe(403);
  });

  test('RBAC restricts Admin routes to ADMIN only (rejects Guest 401 and Student 403)', async () => {
    const hash = await bcrypt.hash('pass1234', 10);
    const student = await User.create({
      name: 'Student',
      email: 's@campus.ac.id',
      student_id: '2401020222',
      password: hash,
      role: 'STUDENT',
    });
    const admin = await User.create({
      name: 'Admin',
      email: 'a@campus.ac.id',
      password: hash,
      role: 'ADMIN',
    });

    const studentLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: student.email, password: 'pass1234' });
    const adminLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: admin.email, password: 'pass1234' });

    const guestRes = await request(app).get('/api/test/admin-only');
    expect(guestRes.status).toBe(401);

    const studRes = await request(app)
      .get('/api/test/admin-only')
      .set('Authorization', `Bearer ${studentLogin.body.data.token}`);
    expect(studRes.status).toBe(403);

    const admRes = await request(app)
      .get('/api/test/admin-only')
      .set('Authorization', `Bearer ${adminLogin.body.data.token}`);
    expect(admRes.status).toBe(200);
    expect(admRes.body.role).toBe('ADMIN');
  });

  test('Guest session issues httpOnly signed cookie, reuses session, and rejects tampered cookie', async () => {
    const agent = request.agent(app);

    const first = await agent.post('/api/guest/session');
    expect(first.status).toBe(201);
    expect(first.body.created).toBe(true);
    const setCookie = first.headers['set-cookie']?.[0] || '';
    expect(setCookie).toMatch(/HttpOnly/i);
    expect(setCookie).toMatch(/SameSite=Lax/i);

    const second = await agent.post('/api/guest/session');
    expect(second.status).toBe(200);
    expect(second.body.created).toBe(false);
    expect(second.body.data.guest_id).toBe(first.body.data.guest_id);

    // Tampered signed cookie rejected with 401
    const tampered = await request(app)
      .post('/api/guest/session')
      .set('Cookie', ['guest_id=s%3A550e8400-e29b-41d4-a716-446655440000.invalidsignature']);
    expect(tampered.status).toBe(401);
  });

  test('Rate limiter enforces 429 when limit exceeded', async () => {
    const r1 = await request(app).get('/api/test/rate-limited');
    const r2 = await request(app).get('/api/test/rate-limited');
    const r3 = await request(app).get('/api/test/rate-limited');
    expect(r1.status).toBe(200);
    expect(r2.status).toBe(200);
    expect(r3.status).toBe(429);
  });
});
