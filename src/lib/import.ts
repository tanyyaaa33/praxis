import { randomUUID } from "node:crypto";
import { getDb, type SourceKind } from "@/lib/db";
import {
  isCanonicalField,
  normalizeEmail,
  normSkill,
  parseYear,
  splitSkills,
  type CanonicalField,
} from "@/lib/fields";
import { SAMPLE_HEADERS, SAMPLE_MAPPING, SAMPLE_NAME, SAMPLE_ROWS } from "@/lib/sample";

const MAX_ROWS = 5000;
const MAX_CELL = 5000;

export type ImportInput = {
  workspaceId: string;
  sourceId?: string;
  kind: SourceKind;
  name: string;
  headers: string[];
  rows: string[][];
  mapping: Record<string, string>;
  spreadsheetId?: string | null;
  sheetName?: string | null;
};

export type ImportResult = {
  sourceId: string;
  imported: number;
  skipped: number;
};

type MappedRow = {
  values: Partial<Record<CanonicalField, string>>;
  columns: Partial<Record<CanonicalField, string>>;
  index: number;
};

export function importTable(input: ImportInput): ImportResult {
  const headers = input.headers.map((header) => header.trim()).slice(0, 60);
  if (headers.length === 0) {
    throw new Error("The sheet has no header row.");
  }
  const mapping = cleanMapping(headers, input.mapping);
  const mappedFields = new Set(Object.values(mapping));
  if (!mappedFields.has("full_name") && !mappedFields.has("email")) {
    throw new Error("Map a name or an email column so each row can become an applicant.");
  }

  const dataRows = input.rows.slice(0, MAX_ROWS);
  const prepared: MappedRow[] = [];
  let skipped = 0;
  dataRows.forEach((row, index) => {
    const values: Partial<Record<CanonicalField, string>> = {};
    const columns: Partial<Record<CanonicalField, string>> = {};
    headers.forEach((header, columnIndex) => {
      const field = mapping[header];
      if (!field) return;
      const raw = (row[columnIndex] ?? "").trim().slice(0, MAX_CELL);
      if (!raw) return;
      values[field] = raw;
      columns[field] = header;
    });
    if (Object.keys(values).length === 0) {
      skipped += 1;
      return;
    }
    prepared.push({ values, columns, index });
  });

  const deduped = dedupeRows(prepared);

  const db = getDb();
  const now = new Date().toISOString();
  const sourceId = input.sourceId ?? randomUUID();

  db.exec("BEGIN");
  try {
    const existing = db.prepare("SELECT id FROM sources WHERE id = ? AND workspace_id = ?").get(sourceId, input.workspaceId);
    if (existing) {
      db.prepare(
        `UPDATE sources
         SET kind = ?, name = ?, spreadsheet_id = ?, sheet_name = ?, headers_json = ?, mapping_json = ?,
             snapshot_json = ?, status = 'ready', last_error = NULL
         WHERE id = ?`,
      ).run(
        input.kind,
        input.name.trim() || "Untitled sheet",
        input.spreadsheetId ?? null,
        input.sheetName ?? null,
        JSON.stringify(headers),
        JSON.stringify(mapping),
        JSON.stringify(dataRows),
        sourceId,
      );
    } else {
      db.prepare(
        `INSERT INTO sources (
           id, workspace_id, kind, name, spreadsheet_id, sheet_name, headers_json, mapping_json,
           snapshot_json, status, last_synced_at, last_error, row_count, created_at
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'ready', NULL, NULL, 0, ?)`,
      ).run(
        sourceId,
        input.workspaceId,
        input.kind,
        input.name.trim() || "Untitled sheet",
        input.spreadsheetId ?? null,
        input.sheetName ?? null,
        JSON.stringify(headers),
        JSON.stringify(mapping),
        JSON.stringify(dataRows),
        now,
      );
    }

    const previousIds = new Set<string>();
    for (const row of db.prepare("SELECT DISTINCT candidate_id FROM facts WHERE source_id = ?").all(sourceId)) {
      previousIds.add(String(row.candidate_id));
    }
    const previousKeys = new Map<string, string>();
    for (const row of db.prepare("SELECT external_key, candidate_id FROM candidate_keys WHERE source_id = ?").all(sourceId)) {
      previousKeys.set(String(row.external_key), String(row.candidate_id));
    }

    db.prepare("DELETE FROM facts WHERE source_id = ?").run(sourceId);
    db.prepare("DELETE FROM candidate_skills WHERE source_id = ?").run(sourceId);
    db.prepare("DELETE FROM candidate_keys WHERE source_id = ?").run(sourceId);

    const insertCandidate = db.prepare(
      `INSERT INTO candidates (
         id, workspace_id, email, full_name, created_at, updated_at
       ) VALUES (?, ?, ?, 'Unnamed applicant', ?, ?)`,
    );
    const findByEmail = db.prepare("SELECT id, email FROM candidates WHERE workspace_id = ? AND email = ?");
    const upsertKey = db.prepare(
      `INSERT INTO candidate_keys (source_id, external_key, candidate_id) VALUES (?, ?, ?)
       ON CONFLICT(source_id, external_key) DO UPDATE SET candidate_id = excluded.candidate_id`,
    );
    const setEmail = db.prepare("UPDATE candidates SET email = ? WHERE id = ? AND email IS NULL");
    const insertFact = db.prepare(
      `INSERT INTO facts (id, candidate_id, source_id, field, value, origin, column_name, created_at)
       VALUES (?, ?, ?, ?, ?, 'imported', ?, ?)`,
    );
    const insertSkill = db.prepare(
      `INSERT OR IGNORE INTO candidate_skills (candidate_id, source_id, skill, skill_norm) VALUES (?, ?, ?, ?)`,
    );

    const touched = new Set<string>();

    for (const row of deduped) {
      const email = normalizeEmail(row.values.email);
      const externalKey = email ?? `row:${row.index + 2}`;
      let candidateId: string | null = null;

      if (email) {
        const match = findByEmail.get(input.workspaceId, email);
        if (match) candidateId = String(match.id);
      }
      if (!candidateId) {
        candidateId = previousKeys.get(externalKey) ?? null;
        if (candidateId && !db.prepare("SELECT id FROM candidates WHERE id = ?").get(candidateId)) {
          candidateId = null;
        }
      }
      if (!candidateId) {
        candidateId = randomUUID();
        insertCandidate.run(candidateId, input.workspaceId, email, now, now);
      } else if (email) {
        setEmail.run(email, candidateId);
      }

      upsertKey.run(sourceId, externalKey, candidateId);
      touched.add(candidateId);

      for (const field of Object.keys(row.values) as CanonicalField[]) {
        const value = row.values[field];
        if (!value) continue;
        insertFact.run(randomUUID(), candidateId, sourceId, field, value, row.columns[field] ?? null, now);
        if (field === "skills") {
          for (const skill of splitSkills(value)) {
            insertSkill.run(candidateId, sourceId, skill, normSkill(skill));
          }
        }
      }
    }

    db.prepare(
      `DELETE FROM candidates
       WHERE workspace_id = ?
         AND id NOT IN (SELECT candidate_id FROM facts)`,
    ).run(input.workspaceId);

    for (const candidateId of new Set([...previousIds, ...touched])) {
      const stillThere = db.prepare("SELECT id FROM candidates WHERE id = ?").get(candidateId);
      if (stillThere) refreshCandidate(candidateId, now);
    }

    db.prepare(
      `UPDATE sources SET last_synced_at = ?, row_count = ?, status = 'ready', last_error = NULL WHERE id = ?`,
    ).run(now, deduped.length, sourceId);

    db.exec("COMMIT");
    return { sourceId, imported: deduped.length, skipped };
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
}

export function importSample(workspaceId: string): ImportResult {
  const db = getDb();
  const existing = db
    .prepare("SELECT id FROM sources WHERE workspace_id = ? AND kind = 'sample' ORDER BY created_at ASC LIMIT 1")
    .get(workspaceId);
  return importTable({
    workspaceId,
    sourceId: existing ? String(existing.id) : undefined,
    kind: "sample",
    name: SAMPLE_NAME,
    headers: [...SAMPLE_HEADERS],
    rows: SAMPLE_ROWS,
    mapping: SAMPLE_MAPPING,
  });
}

export function removeSource(workspaceId: string, sourceId: string) {
  const db = getDb();
  const source = db.prepare("SELECT id FROM sources WHERE id = ? AND workspace_id = ?").get(sourceId, workspaceId);
  if (!source) return;
  db.exec("BEGIN");
  try {
    db.prepare("DELETE FROM sources WHERE id = ?").run(sourceId);
    db.prepare(
      `DELETE FROM candidates
       WHERE workspace_id = ?
         AND id NOT IN (SELECT candidate_id FROM facts)`,
    ).run(workspaceId);
    db.exec("COMMIT");
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
}

export function markSourceError(sourceId: string, message: string) {
  getDb().prepare("UPDATE sources SET status = 'error', last_error = ? WHERE id = ?").run(message, sourceId);
}

function cleanMapping(headers: string[], mapping: Record<string, string>): Record<string, CanonicalField | ""> {
  const used = new Set<CanonicalField>();
  const clean: Record<string, CanonicalField | ""> = {};
  for (const header of headers) {
    const value = mapping[header] ?? "";
    if (value && isCanonicalField(value) && !used.has(value)) {
      clean[header] = value;
      used.add(value);
    } else {
      clean[header] = "";
    }
  }
  return clean;
}

function dedupeRows(rows: MappedRow[]): MappedRow[] {
  const byEmail = new Map<string, MappedRow>();
  const withoutEmail: MappedRow[] = [];
  for (const row of rows) {
    const email = normalizeEmail(row.values.email);
    if (!email) {
      withoutEmail.push(row);
      continue;
    }
    byEmail.set(email, row);
  }
  return [...byEmail.values(), ...withoutEmail];
}

function refreshCandidate(candidateId: string, now: string) {
  const db = getDb();
  const facts = db
    .prepare(
      `SELECT field, value FROM facts WHERE candidate_id = ? ORDER BY created_at ASC, rowid ASC`,
    )
    .all(candidateId);
  const latest: Partial<Record<CanonicalField, string>> = {};
  for (const fact of facts) {
    const field = String(fact.field);
    const value = String(fact.value);
    if (isCanonicalField(field) && value.trim()) latest[field] = value;
  }
  const skills = db
    .prepare(
      `SELECT skill, skill_norm FROM candidate_skills WHERE candidate_id = ? ORDER BY skill COLLATE NOCASE`,
    )
    .all(candidateId);
  const seen = new Set<string>();
  const skillLabels: string[] = [];
  for (const skill of skills) {
    const norm = String(skill.skill_norm);
    if (seen.has(norm)) continue;
    seen.add(norm);
    skillLabels.push(String(skill.skill));
  }
  const email = normalizeEmail(latest.email);
  const fullName = latest.full_name?.trim() || email || "Unnamed applicant";
  db.prepare(
    `UPDATE candidates SET
       email = ?,
       full_name = ?,
       phone = ?,
       role = ?,
       college = ?,
       degree = ?,
       graduation_year = ?,
       location = ?,
       skills_text = ?,
       experience = ?,
       projects = ?,
       github = ?,
       portfolio = ?,
       codeforces = ?,
       resume_url = ?,
       notes = ?,
       updated_at = ?
     WHERE id = ?`,
  ).run(
    email,
    fullName,
    latest.phone ?? null,
    latest.role ?? null,
    latest.college ?? null,
    latest.degree ?? null,
    latest.graduation_year ? parseYear(latest.graduation_year) : null,
    latest.location ?? null,
    skillLabels.length ? skillLabels.join(" · ") : null,
    latest.experience ?? null,
    latest.projects ?? null,
    latest.github ?? null,
    latest.portfolio ?? null,
    latest.codeforces ?? null,
    latest.resume_url ?? null,
    latest.notes ?? null,
    now,
    candidateId,
  );
}
