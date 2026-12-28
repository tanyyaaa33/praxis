import fs from "node:fs";
import path from "node:path";
import { DatabaseSync, type SqlValue } from "node:sqlite";
import type { CanonicalField } from "@/lib/fields";

const globalForDb = globalThis as unknown as { praxisDb?: DatabaseSync };

export type User = {
  id: string;
  email: string;
  name: string;
  passwordHash: string;
  createdAt: string;
};

export type Workspace = {
  id: string;
  name: string;
  ownerId: string;
  createdAt: string;
};

export type SourceKind = "google_sheet" | "csv" | "sample";

export type Source = {
  id: string;
  workspaceId: string;
  kind: SourceKind;
  name: string;
  spreadsheetId: string | null;
  sheetName: string | null;
  headers: string[];
  mapping: Record<string, CanonicalField | "">;
  status: string;
  lastSyncedAt: string | null;
  lastError: string | null;
  rowCount: number;
  createdAt: string;
};

export type Candidate = {
  id: string;
  workspaceId: string;
  email: string | null;
  fullName: string;
  phone: string | null;
  role: string | null;
  college: string | null;
  degree: string | null;
  graduationYear: number | null;
  location: string | null;
  skillsText: string | null;
  experience: string | null;
  projects: string | null;
  github: string | null;
  portfolio: string | null;
  codeforces: string | null;
  resumeUrl: string | null;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
};

export type Fact = {
  id: string;
  candidateId: string;
  field: CanonicalField;
  value: string;
  origin: "imported" | "claimed" | "demonstrated";
  columnName: string | null;
  sourceId: string;
  sourceName: string;
  createdAt: string;
};

export type Pool = {
  id: string;
  workspaceId: string;
  name: string;
  queryJson: string;
  createdAt: string;
};

export type GoogleAccount = {
  userId: string;
  email: string | null;
  accessToken: string;
  refreshToken: string | null;
  expiresAt: number;
};

function text(row: Record<string, SqlValue>, key: string): string {
  const value = row[key];
  if (typeof value === "string") return value;
  if (value == null) return "";
  return String(value);
}

function nullable(row: Record<string, SqlValue>, key: string): string | null {
  const value = row[key];
  if (value == null || value === "") return null;
  return typeof value === "string" ? value : String(value);
}

function integer(row: Record<string, SqlValue>, key: string): number | null {
  const value = row[key];
  if (typeof value === "number") return value;
  if (typeof value === "bigint") return Number(value);
  return null;
}

export function getDb(): DatabaseSync {
  if (!globalForDb.praxisDb) {
    const dir = path.join(process.cwd(), "data");
    fs.mkdirSync(dir, { recursive: true });
    const db = new DatabaseSync(path.join(dir, "praxis.db"));
    db.exec("PRAGMA journal_mode = WAL;");
    db.exec("PRAGMA foreign_keys = ON;");
    migrate(db);
    globalForDb.praxisDb = db;
  }
  return globalForDb.praxisDb;
}

function migrate(db: DatabaseSync) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      email TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS workspaces (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      owner_id TEXT NOT NULL REFERENCES users(id),
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS google_accounts (
      user_id TEXT PRIMARY KEY REFERENCES users(id),
      email TEXT,
      access_token TEXT NOT NULL,
      refresh_token TEXT,
      expires_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sources (
      id TEXT PRIMARY KEY,
      workspace_id TEXT NOT NULL REFERENCES workspaces(id),
      kind TEXT NOT NULL,
      name TEXT NOT NULL,
      spreadsheet_id TEXT,
      sheet_name TEXT,
      headers_json TEXT NOT NULL DEFAULT '[]',
      mapping_json TEXT NOT NULL DEFAULT '{}',
      snapshot_json TEXT,
      status TEXT NOT NULL,
      last_synced_at TEXT,
      last_error TEXT,
      row_count INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS candidates (
      id TEXT PRIMARY KEY,
      workspace_id TEXT NOT NULL REFERENCES workspaces(id),
      email TEXT,
      full_name TEXT NOT NULL,
      phone TEXT,
      role TEXT,
      college TEXT,
      degree TEXT,
      graduation_year INTEGER,
      location TEXT,
      skills_text TEXT,
      experience TEXT,
      projects TEXT,
      github TEXT,
      portfolio TEXT,
      codeforces TEXT,
      resume_url TEXT,
      notes TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE UNIQUE INDEX IF NOT EXISTS candidates_workspace_email
      ON candidates(workspace_id, email) WHERE email IS NOT NULL;

    CREATE INDEX IF NOT EXISTS candidates_workspace ON candidates(workspace_id);

    CREATE TABLE IF NOT EXISTS candidate_keys (
      source_id TEXT NOT NULL REFERENCES sources(id) ON DELETE CASCADE,
      external_key TEXT NOT NULL,
      candidate_id TEXT NOT NULL REFERENCES candidates(id) ON DELETE CASCADE,
      PRIMARY KEY (source_id, external_key)
    );

    CREATE TABLE IF NOT EXISTS facts (
      id TEXT PRIMARY KEY,
      candidate_id TEXT NOT NULL REFERENCES candidates(id) ON DELETE CASCADE,
      source_id TEXT NOT NULL REFERENCES sources(id) ON DELETE CASCADE,
      field TEXT NOT NULL,
      value TEXT NOT NULL,
      origin TEXT NOT NULL DEFAULT 'imported',
      column_name TEXT,
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS facts_candidate ON facts(candidate_id);
    CREATE INDEX IF NOT EXISTS facts_source ON facts(source_id);

    CREATE TABLE IF NOT EXISTS candidate_skills (
      candidate_id TEXT NOT NULL REFERENCES candidates(id) ON DELETE CASCADE,
      source_id TEXT NOT NULL REFERENCES sources(id) ON DELETE CASCADE,
      skill TEXT NOT NULL,
      skill_norm TEXT NOT NULL,
      PRIMARY KEY (candidate_id, source_id, skill_norm)
    );

    CREATE INDEX IF NOT EXISTS skills_norm ON candidate_skills(skill_norm);

    CREATE TABLE IF NOT EXISTS pools (
      id TEXT PRIMARY KEY,
      workspace_id TEXT NOT NULL REFERENCES workspaces(id),
      name TEXT NOT NULL,
      query_json TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
  `);
}

export function mapUser(row: Record<string, SqlValue>): User {
  return {
    id: text(row, "id"),
    email: text(row, "email"),
    name: text(row, "name"),
    passwordHash: text(row, "password_hash"),
    createdAt: text(row, "created_at"),
  };
}

export function mapWorkspace(row: Record<string, SqlValue>): Workspace {
  return {
    id: text(row, "id"),
    name: text(row, "name"),
    ownerId: text(row, "owner_id"),
    createdAt: text(row, "created_at"),
  };
}

export function mapSource(row: Record<string, SqlValue>): Source {
  let headers: string[] = [];
  let mapping: Record<string, CanonicalField | ""> = {};
  try {
    const parsed = JSON.parse(text(row, "headers_json"));
    if (Array.isArray(parsed)) headers = parsed.map((item) => String(item));
  } catch {
    headers = [];
  }
  try {
    const parsed = JSON.parse(text(row, "mapping_json")) as Record<string, CanonicalField | "">;
    if (parsed && typeof parsed === "object") mapping = parsed;
  } catch {
    mapping = {};
  }
  const kind = text(row, "kind");
  return {
    id: text(row, "id"),
    workspaceId: text(row, "workspace_id"),
    kind: kind === "google_sheet" || kind === "sample" ? kind : "csv",
    name: text(row, "name"),
    spreadsheetId: nullable(row, "spreadsheet_id"),
    sheetName: nullable(row, "sheet_name"),
    headers,
    mapping,
    status: text(row, "status"),
    lastSyncedAt: nullable(row, "last_synced_at"),
    lastError: nullable(row, "last_error"),
    rowCount: integer(row, "row_count") ?? 0,
    createdAt: text(row, "created_at"),
  };
}

export function mapCandidate(row: Record<string, SqlValue>): Candidate {
  return {
    id: text(row, "id"),
    workspaceId: text(row, "workspace_id"),
    email: nullable(row, "email"),
    fullName: text(row, "full_name"),
    phone: nullable(row, "phone"),
    role: nullable(row, "role"),
    college: nullable(row, "college"),
    degree: nullable(row, "degree"),
    graduationYear: integer(row, "graduation_year"),
    location: nullable(row, "location"),
    skillsText: nullable(row, "skills_text"),
    experience: nullable(row, "experience"),
    projects: nullable(row, "projects"),
    github: nullable(row, "github"),
    portfolio: nullable(row, "portfolio"),
    codeforces: nullable(row, "codeforces"),
    resumeUrl: nullable(row, "resume_url"),
    notes: nullable(row, "notes"),
    createdAt: text(row, "created_at"),
    updatedAt: text(row, "updated_at"),
  };
}

export function mapPool(row: Record<string, SqlValue>): Pool {
  return {
    id: text(row, "id"),
    workspaceId: text(row, "workspace_id"),
    name: text(row, "name"),
    queryJson: text(row, "query_json"),
    createdAt: text(row, "created_at"),
  };
}

export function mapGoogleAccount(row: Record<string, SqlValue>): GoogleAccount {
  return {
    userId: text(row, "user_id"),
    email: nullable(row, "email"),
    accessToken: text(row, "access_token"),
    refreshToken: nullable(row, "refresh_token"),
    expiresAt: integer(row, "expires_at") ?? 0,
  };
}
