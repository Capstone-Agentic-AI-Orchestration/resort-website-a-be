import { randomBytes, scrypt as scryptCallback, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import type { Request, Response } from 'express';

import { createCustomerAccount, findCustomerAccountByEmail } from './data/customer-accounts.js';
import { storeCustomerSession } from './data/customer-sessions.js';

const scrypt = promisify(scryptCallback);
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const passwordLength = 64;

function validCredentials(value: unknown): value is { email: string; password: string } {
  if (typeof value !== 'object' || value === null) return false;
  const { email, password } = value as Record<string, unknown>;
  return typeof email === 'string' && email.trim().length <= 254 && emailPattern.test(email.trim()) &&
    typeof password === 'string' && password.length >= 8 && password.length <= 128;
}

async function passwordHash(password: string, salt: string): Promise<Buffer> {
  return (await scrypt(password, salt, passwordLength)) as Buffer;
}

export async function signup(req: Request, res: Response): Promise<void> {
  if (!validCredentials(req.body)) {
    res.status(400).json({ error: 'Enter a valid email and a password of at least 8 characters.' });
    return;
  }

  const email = req.body.email.trim();
  const passwordSalt = randomBytes(16).toString('hex');
  const hashed = await passwordHash(req.body.password, passwordSalt);

  try {
    const customer = createCustomerAccount({ email, passwordHash: hashed.toString('hex'), passwordSalt });
    res.status(201).json({ customer: { id: customer.id, email: customer.email } });
  } catch (error) {
    if (error instanceof Error && /unique constraint/i.test(error.message)) {
      res.status(409).json({ error: 'An account with this email already exists.' });
      return;
    }
    throw error;
  }
}

export async function login(req: Request, res: Response): Promise<void> {
  if (!validCredentials(req.body)) {
    res.status(400).json({ error: 'Enter a valid email and password.' });
    return;
  }

  const account = findCustomerAccountByEmail(req.body.email.trim());
  // Use a fixed-size comparison for unknown accounts as well as known ones.
  const salt = account?.passwordSalt ?? randomBytes(16).toString('hex');
  const actualHash = await passwordHash(req.body.password, salt);
  const expectedHash = account ? Buffer.from(account.passwordHash, 'hex') : Buffer.alloc(passwordLength);
  const comparableHash = expectedHash.length === actualHash.length ? expectedHash : Buffer.alloc(passwordLength);
  const matches = timingSafeEqual(actualHash, comparableHash) && Boolean(account) &&
    expectedHash.length === actualHash.length;

  if (!account || !matches) {
    res.status(401).json({ error: 'Email or password is incorrect.' });
    return;
  }

  const token = randomBytes(32).toString('base64url');
  storeCustomerSession(account.id, token);
  res.json({ customer: { id: account.id, email: account.email }, token });
}
