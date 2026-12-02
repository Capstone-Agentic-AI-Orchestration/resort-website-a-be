import Database from 'better-sqlite3';
import { mkdirSync } from 'node:fs';
import path from 'node:path';

export interface CustomerAccount {
  id: number;
  email: string;
  passwordHash: string;
  passwordSalt: string;
  createdAt: string;
}

export interface CreateCustomerAccountInput {
  email: string;
  passwordHash: string;
  passwordSalt: string;
}

const databasePath = (): string =>
  process.env.CUSTOMER_ACCOUNTS_DB_PATH ?? path.resolve(process.cwd(), 'data', 'customer-accounts.sqlite');

function getDatabase(): Database.Database {
  const filePath = databasePath();
  mkdirSync(path.dirname(filePath), { recursive: true });

  const database = new Database(filePath);
  database.pragma('journal_mode = WAL');
  database.exec(`
    CREATE TABLE IF NOT EXISTS customer_accounts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT NOT NULL COLLATE NOCASE UNIQUE,
      password_hash TEXT NOT NULL,
      password_salt TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
    )
  `);

  return database;
}

export function createCustomerAccount({
  email,
  passwordHash,
  passwordSalt,
}: CreateCustomerAccountInput): CustomerAccount {
  const database = getDatabase();

  try {
    const result = database
      .prepare(`
        INSERT INTO customer_accounts (email, password_hash, password_salt)
        VALUES (@email, @passwordHash, @passwordSalt)
      `)
      .run({ email: email.trim(), passwordHash, passwordSalt });

    return database
      .prepare(`
        SELECT id, email, password_hash AS passwordHash, password_salt AS passwordSalt,
               created_at AS createdAt
        FROM customer_accounts
        WHERE id = ?
      `)
      .get(result.lastInsertRowid) as CustomerAccount;
  } finally {
    database.close();
  }
}

export function findCustomerAccountByEmail(email: string): CustomerAccount | undefined {
  const database = getDatabase();

  try {
    return database
      .prepare(`
        SELECT id, email, password_hash AS passwordHash, password_salt AS passwordSalt,
               created_at AS createdAt
        FROM customer_accounts
        WHERE email = ?
      `)
      .get(email.trim()) as CustomerAccount | undefined;
  } finally {
    database.close();
  }
}
