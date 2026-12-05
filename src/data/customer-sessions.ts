import Database from 'better-sqlite3';
import path from 'node:path';
import { createHash } from 'node:crypto';

const databasePath = (): string =>
  process.env.CUSTOMER_ACCOUNTS_DB_PATH ?? path.resolve(process.cwd(), 'data', 'customer-accounts.sqlite');

export function storeCustomerSession(customerId: number, token: string): void {
  const database = new Database(databasePath());
  try {
    database.exec(`
      CREATE TABLE IF NOT EXISTS customer_sessions (
        token_hash TEXT PRIMARY KEY,
        customer_id INTEGER NOT NULL REFERENCES customer_accounts(id) ON DELETE CASCADE,
        created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
      )
    `);
    database.prepare('INSERT INTO customer_sessions (token_hash, customer_id) VALUES (?, ?)')
      .run(createHash('sha256').update(token).digest('hex'), customerId);
  } finally {
    database.close();
  }
}
