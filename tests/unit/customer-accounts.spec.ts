import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

describe('customer accounts data access', () => {
  let directory: string;

  beforeEach(() => {
    directory = mkdtempSync(path.join(tmpdir(), 'customer-accounts-'));
    process.env.CUSTOMER_ACCOUNTS_DB_PATH = path.join(directory, 'accounts.sqlite');
  });

  afterEach(() => {
    delete process.env.CUSTOMER_ACCOUNTS_DB_PATH;
    rmSync(directory, { recursive: true, force: true });
  });

  it('creates and finds an account with its persisted fields', async () => {
    const { createCustomerAccount, findCustomerAccountByEmail } = await import('../../src/data/customer-accounts.js');

    const created = createCustomerAccount({
      email: ' Guest@Example.com ',
      passwordHash: 'hash-value',
      passwordSalt: 'salt-value',
    });

    expect(created).toEqual({
      id: expect.any(Number),
      email: 'Guest@Example.com',
      passwordHash: 'hash-value',
      passwordSalt: 'salt-value',
      createdAt: expect.any(String),
    });
    expect(findCustomerAccountByEmail('guest@example.com')).toEqual(created);
  });

  it('returns undefined for an unknown email', async () => {
    const { findCustomerAccountByEmail } = await import('../../src/data/customer-accounts.js');

    expect(findCustomerAccountByEmail('missing@example.com')).toBeUndefined();
  });
});
