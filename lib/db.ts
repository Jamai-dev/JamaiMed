import "server-only";
import { mkdirSync } from "node:fs";
import path from "node:path";
import { createClient, type Client, type InValue, type ResultSet, type Transaction } from "@libsql/client";
import { hashPassword } from "./auth/password";

// The club's database (SQLite language).
// - Online (Vercel) and whenever TURSO_DATABASE_URL is set: the hosted Turso database,
//   shared by every server and kept between restarts.
// - Locally without Turso settings: the file data/club.db (not committed).
// Tables are created automatically, with demo accounts, when the database is empty.

const LOCAL_DIR = path.join(process.cwd(), "data");

// Demo accounts (made-up people). Password for all of them: Demo-Tennis-2026!
const DEMO_PASSWORD = "Demo-Tennis-2026!";
const DEMO_USERS = [
  {
    email: "salma.bennani@example.com", phone: "+212600000001", first_name: "Salma", last_name: "Bennani",
    roles: ["administrateur", "joueur"], license_number: "DEMO-0001", ranking: "15/2",
  },
  {
    email: "youssef.alaoui@example.com", phone: "+212600000002", first_name: "Youssef", last_name: "Alaoui",
    roles: ["responsable_defis", "joueur"], license_number: "DEMO-0002", ranking: "30",
  },
  {
    email: "nadia.tazi@example.com", phone: "+212600000003", first_name: "Nadia", last_name: "Tazi",
    roles: ["joueur"], license_number: "DEMO-0003", ranking: "30/3",
  },
];

// US-003: columns added to "users" after it was first created.
// They are added on start-up to a database that does not have them yet.
const USER_COLUMNS_US003: Record<string, string> = {
  license_number: "TEXT",          // n° de licence: changed only by a club official (epic E1)
  ranking: "TEXT",                 // classement: changed only by a club official (epic E1)
  photo: "BLOB",                   // profile photo, JPEG 256×256
  photo_updated_at: "INTEGER",     // timestamp in ms, used to refresh cached images
};

const SCHEMA = `
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    email TEXT NOT NULL UNIQUE,
    phone TEXT UNIQUE,
    first_name TEXT NOT NULL,
    last_name TEXT NOT NULL,
    password_hash TEXT NOT NULL,
    failed_attempts INTEGER NOT NULL DEFAULT 0,
    locked_until INTEGER,               -- timestamp in ms, null when not locked
    created_at INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS sessions (
    token_hash TEXT PRIMARY KEY,        -- the cookie holds the token, the database only its hash
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at INTEGER NOT NULL,
    last_seen_at INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS password_resets (
    token_hash TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    expires_at INTEGER NOT NULL,
    used_at INTEGER
  );

  -- US-002: one row per (member, role), so a member can hold several roles.
  CREATE TABLE IF NOT EXISTS user_roles (
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    role TEXT NOT NULL,
    PRIMARY KEY (user_id, role)
  );

  -- US-002: history of every role change (who, what, by whom, when). Rows are only added.
  CREATE TABLE IF NOT EXISTS role_changes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    role TEXT NOT NULL,
    action TEXT NOT NULL CHECK (action IN ('ajout', 'retrait')),
    changed_by INTEGER REFERENCES users(id),
    changed_at INTEGER NOT NULL
  );

  -- US-003: pending email changes, confirmed by a one-time link sent to the new address.
  CREATE TABLE IF NOT EXISTS email_changes (
    token_hash TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    new_email TEXT NOT NULL,
    expires_at INTEGER NOT NULL,
    used_at INTEGER
  );
`;

function connect(): Client {
  const url = process.env.TURSO_DATABASE_URL;
  if (url) return createClient({ url, authToken: process.env.TURSO_AUTH_TOKEN });
  if (process.env.VERCEL) {
    throw new Error("TURSO_DATABASE_URL manque : ajoutez les réglages Turso dans Vercel (voir .env.example).");
  }
  mkdirSync(LOCAL_DIR, { recursive: true });
  return createClient({ url: "file:data/club.db" });
}

// Creates missing tables and columns, then the demo data if the database is empty.
// Several servers may start at the same time: every step can safely run twice.
async function prepare(client: Client): Promise<void> {
  await client.executeMultiple(SCHEMA);

  const columns = await client.execute("PRAGMA table_info(users)");
  const existing = new Set(columns.rows.map((row) => String(row.name)));
  for (const [column, type] of Object.entries(USER_COLUMNS_US003)) {
    if (existing.has(column)) continue;
    try {
      await client.execute(`ALTER TABLE users ADD COLUMN ${column} ${type}`);
    } catch (e) {
      if (!String(e).includes("duplicate column")) throw e; // added by another server meanwhile
    }
  }

  const users = await client.execute("SELECT COUNT(*) AS n FROM users");
  if (Number(users.rows[0].n) === 0) {
    const now = Date.now();
    await client.batch(
      DEMO_USERS.map((u) => ({
        sql: `INSERT OR IGNORE INTO users (email, phone, first_name, last_name, password_hash, created_at)
              VALUES (?, ?, ?, ?, ?, ?)`,
        args: [u.email, u.phone, u.first_name, u.last_name, hashPassword(DEMO_PASSWORD), now],
      })),
      "write",
    );
  }

  // Demo roles, given once (also completes a database created before US-002).
  const roles = await client.execute("SELECT COUNT(*) AS n FROM user_roles");
  if (Number(roles.rows[0].n) === 0) {
    await client.batch(
      DEMO_USERS.flatMap((u) =>
        u.roles.map((role) => ({
          sql: "INSERT OR IGNORE INTO user_roles (user_id, role) SELECT id, ? FROM users WHERE email = ?",
          args: [role, u.email],
        })),
      ),
      "write",
    );
  }

  // Demo licence numbers and rankings (made-up values), only where still empty.
  await client.batch(
    DEMO_USERS.map((u) => ({
      sql: "UPDATE users SET license_number = ?, ranking = ? WHERE email = ? AND license_number IS NULL",
      args: [u.license_number, u.ranking, u.email],
    })),
    "write",
  );
}

// One connection per server process (kept across hot reloads in development).
const globalForDb = globalThis as unknown as { clubDb?: Promise<Client> };

function getClient(): Promise<Client> {
  globalForDb.clubDb ??= (async () => {
    const client = connect();
    await prepare(client);
    return client;
  })().catch((e) => {
    globalForDb.clubDb = undefined; // try again on the next request
    throw e;
  });
  return globalForDb.clubDb;
}

// ---- Small helpers used everywhere in the app ----

export type Args = InValue[];
type Executor = Pick<Client, "execute"> | Transaction;

function toObjects<T>(result: ResultSet): T[] {
  return result.rows.map((row) => Object.fromEntries(result.columns.map((c, i) => [c, row[i]])) as T);
}

/** All rows of a SELECT. Pass `tx` to run it inside a transaction. */
export async function all<T>(sql: string, args: Args = [], tx?: Executor): Promise<T[]> {
  const executor = tx ?? (await getClient());
  return toObjects<T>(await executor.execute({ sql, args }));
}

/** The first row of a SELECT, or undefined. */
export async function get<T>(sql: string, args: Args = [], tx?: Executor): Promise<T | undefined> {
  return (await all<T>(sql, args, tx))[0];
}

/** Runs an INSERT, UPDATE or DELETE and returns how many rows it changed. */
export async function run(sql: string, args: Args = [], tx?: Executor): Promise<number> {
  const executor = tx ?? (await getClient());
  return (await executor.execute({ sql, args })).rowsAffected;
}

/** Runs several statements as one: either all of them are saved, or none. */
export async function transaction<T>(work: (tx: Transaction) => Promise<T>): Promise<T> {
  const tx = await (await getClient()).transaction("write");
  try {
    const result = await work(tx);
    await tx.commit();
    return result;
  } catch (e) {
    await tx.rollback();
    throw e;
  } finally {
    tx.close();
  }
}

/** True when the database refused a value already used elsewhere (UNIQUE rule). */
export function isUniqueViolation(error: unknown): boolean {
  return String(error).includes("UNIQUE constraint failed");
}

export type User = {
  id: number;
  email: string;
  phone: string | null;
  first_name: string;
  last_name: string;
  password_hash: string;
  failed_attempts: number;
  locked_until: number | null;
  license_number: string | null;
  ranking: string | null;
  photo_updated_at: number | null; // null when the member has no photo
};

// Columns of "users" loaded with the session: everything except the photo itself,
// which is only read when the image is requested.
export const USER_COLUMNS =
  "u.id, u.email, u.phone, u.first_name, u.last_name, u.password_hash, u.failed_attempts, " +
  "u.locked_until, u.license_number, u.ranking, u.photo_updated_at";
