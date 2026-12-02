import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import Database from 'better-sqlite3';
import { createHash } from 'node:crypto';
import request from 'supertest';

import { app } from '../../src/app.js';

describe('customer authentication routes', () => {
  let directory: string;
  let databasePath: string;

  beforeEach(() => {
    directory = mkdtempSync(path.join(tmpdir(), 'customer-auth-'));
    databasePath = path.join(directory, 'accounts.sqlite');
    process.env.CUSTOMER_ACCOUNTS_DB_PATH = databasePath;
  });

  afterEach(() => {
    delete process.env.CUSTOMER_ACCOUNTS_DB_PATH;
    rmSync(directory, { recursive: true, force: true });
  });

  it('signs up a customer with a persisted scrypt password hash', async () => {
    const response = await request(app).post('/auth/signup').send({
      email: 'guest@example.com',
      password: 'correct-horse',
    });

    expect(response.status).toBe(201);
    expect(response.body.customer).toEqual({ id: expect.any(Number), email: 'guest@example.com' });
    const database = new Database(databasePath);
    const row = database.prepare('SELECT password_hash, password_salt FROM customer_accounts WHERE id = ?')
      .get(response.body.customer.id) as { password_hash: string; password_salt: string };
    database.close();
    expect(row.password_salt).toHaveLength(32);
    expect(row.password_hash).toHaveLength(128);
    expect(response.body).not.toHaveProperty('passwordHash');
  });

  it('logs in and stores only a hash of the opaque token', async () => {
    await request(app).post('/auth/signup').send({ email: 'guest@example.com', password: 'correct-horse' });
    const response = await request(app).post('/auth/login').send({
      email: 'guest@example.com',
      password: 'correct-horse',
    });

    expect(response.status).toBe(200);
    expect(response.body.customer).toEqual({ id: expect.any(Number), email: 'guest@example.com' });
    expect(response.body.token).toEqual(expect.any(String));
    const database = new Database(databasePath);
    const row = database.prepare('SELECT token_hash FROM customer_sessions WHERE customer_id = ?')
      .get(response.body.customer.id) as { token_hash: string };
    database.close();
    expect(row.token_hash).toBe(createHash('sha256').update(response.body.token).digest('hex'));
    expect(row.token_hash).not.toBe(response.body.token);
  });

  it('rejects duplicate signup with a clear conflict response', async () => {
    const payload = { email: 'guest@example.com', password: 'correct-horse' };
    await request(app).post('/auth/signup').send(payload);
    const response = await request(app).post('/auth/signup').send(payload);

    expect(response.status).toBe(409);
    expect(response.body.error).toMatch(/already exists/i);
  });

  it('rejects invalid credentials and invalid signup input with 4xx responses', async () => {
    const signup = await request(app).post('/auth/signup').send({ email: 'not-an-email', password: 'short' });
    const login = await request(app).post('/auth/login').send({
      email: 'guest@example.com',
      password: 'incorrect-pass',
    });

    expect(signup.status).toBe(400);
    expect(signup.body.error).toBeTruthy();
    expect(login.status).toBe(401);
    expect(login.body.error).toMatch(/incorrect/i);
  });
});
