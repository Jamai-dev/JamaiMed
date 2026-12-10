import "server-only";
import { mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { hashPassword } from "./auth/password";

// SQLite database, created automatically with demo accounts the first time it is opened.
// - Locally: data/club.db (not committed), kept between restarts.
// - On Vercel: the project folder is read-only, so the file goes to the temporary folder.
//   It is a demo only: the file is lost when the server restarts (demo accounts come back),
//   and each Vercel server instance has its own copy.

const DB_FILE = process.env.VERCEL
  ? path.join(tmpdir(), "club.db")
  : path.join(process.cwd(), "data", "club.db");

// Demo accounts (made-up people). Password for all of them: Demo-Tennis-2026!
const DEMO_PASSWORD = "Demo-Tennis-2026!";
const DEMO_USERS = [
  {
    email: "salma.bennani@example.com", phone: "+212600000001", first_name: "Salma", last_name: "Bennani",
    roles: ["administrateur", "joueur"],
  },
  {
    email: "youssef.alaoui@example.com", phone: "+212600000002", first_name: "Youssef", last_name: "Alaoui",
    roles: ["responsable_defis", "joueur"],
  },
  {
    email: "nadia.tazi@example.com", phone: "+212600000003", first_name: "Nadia", last_name: "Tazi",
    roles: ["joueur"],
  },
];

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
`;

function openDatabase(): DatabaseSync {
  mkdirSync(path.dirname(DB_FILE), { recursive: true });
  const db = new DatabaseSync(DB_FILE);
  db.exec("PRAGMA foreign_keys = ON;");
  db.exec(SCHEMA);

  const { count } = db.prepare("SELECT COUNT(*) AS count FROM users").get() as { count: number };
  if (count === 0) {
    const insert = db.prepare(
      "INSERT INTO users (email, phone, first_name, last_name, password_hash, created_at) VALUES (?, ?, ?, ?, ?, ?)",
    );
    for (const u of DEMO_USERS) {
      insert.run(u.email, u.phone, u.first_name, u.last_name, hashPassword(DEMO_PASSWORD), Date.now());
    }
  }

  // Demo roles, given once (also completes a database created before US-002).
  const { roleCount } = db.prepare("SELECT COUNT(*) AS roleCount FROM user_roles").get() as { roleCount: number };
  if (roleCount === 0) {
    const giveRole = db.prepare(
      "INSERT OR IGNORE INTO user_roles (user_id, role) SELECT id, ? FROM users WHERE email = ?",
    );
    for (const u of DEMO_USERS) {
      for (const role of u.roles) giveRole.run(role, u.email);
    }
  }
  return db;
}

// One connection per server process (kept across hot reloads in development).
const globalForDb = globalThis as unknown as { clubDb?: DatabaseSync };

export function getDb(): DatabaseSync {
  globalForDb.clubDb ??= openDatabase();
  return globalForDb.clubDb;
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
};
