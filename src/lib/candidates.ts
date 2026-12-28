import { getDb, mapCandidate, mapPool, mapSource, type Candidate, type Fact, type Pool, type Source } from "@/lib/db";
import { expandSkillNorms, isCanonicalField, type CanonicalField } from "@/lib/fields";
import { emptyQuery, type CandidateQuery } from "@/lib/query";

const PAGE_SIZE = 40;

export function pageSize() {
  return PAGE_SIZE;
}

export function listSources(workspaceId: string): Source[] {
  return getDb()
    .prepare("SELECT * FROM sources WHERE workspace_id = ? ORDER BY created_at DESC")
    .all(workspaceId)
    .map(mapSource);
}

export function getSource(workspaceId: string, sourceId: string): Source | null {
  const row = getDb().prepare("SELECT * FROM sources WHERE workspace_id = ? AND id = ?").get(workspaceId, sourceId);
  return row ? mapSource(row) : null;
}

export function sourceSnapshot(sourceId: string): string[][] {
  const row = getDb().prepare("SELECT snapshot_json FROM sources WHERE id = ?").get(sourceId);
  if (!row?.snapshot_json || typeof row.snapshot_json !== "string") return [];
  try {
    const parsed = JSON.parse(row.snapshot_json) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.map((line) => (Array.isArray(line) ? line.map((cell) => String(cell ?? "")) : []));
  } catch {
    return [];
  }
}

export function countCandidates(workspaceId: string): number {
  const row = getDb().prepare("SELECT COUNT(*) AS n FROM candidates WHERE workspace_id = ?").get(workspaceId);
  return Number(row?.n ?? 0);
}

export function listCandidates(workspaceId: string, query: CandidateQuery): { rows: Candidate[]; matched: number; page: number } {
  const { where, params } = buildWhere(workspaceId, query);
  const db = getDb();
  const countRow = db.prepare(`SELECT COUNT(*) AS n FROM candidates c WHERE ${where}`).get(...params);
  const matched = Number(countRow?.n ?? 0);
  const page = Math.min(query.page, Math.max(1, Math.ceil(matched / PAGE_SIZE) || 1));
  const offset = (page - 1) * PAGE_SIZE;
  const rows = db
    .prepare(
      `SELECT c.* FROM candidates c
       WHERE ${where}
       ORDER BY (c.graduation_year IS NULL), c.graduation_year DESC, c.full_name COLLATE NOCASE
       LIMIT ? OFFSET ?`,
    )
    .all(...params, PAGE_SIZE, offset)
    .map(mapCandidate);
  return { rows, matched, page };
}

export function listAllMatching(workspaceId: string, query: CandidateQuery): Candidate[] {
  const { where, params } = buildWhere(workspaceId, query);
  return getDb()
    .prepare(
      `SELECT c.* FROM candidates c
       WHERE ${where}
       ORDER BY (c.graduation_year IS NULL), c.graduation_year DESC, c.full_name COLLATE NOCASE`,
    )
    .all(...params)
    .map(mapCandidate);
}

export function getCandidate(workspaceId: string, candidateId: string): Candidate | null {
  const row = getDb()
    .prepare("SELECT * FROM candidates WHERE workspace_id = ? AND id = ?")
    .get(workspaceId, candidateId);
  return row ? mapCandidate(row) : null;
}

export function candidateFacts(candidateId: string): Fact[] {
  const rows = getDb()
    .prepare(
      `SELECT f.id, f.candidate_id, f.field, f.value, f.origin, f.column_name, f.source_id, f.created_at, s.name AS source_name
       FROM facts f
       JOIN sources s ON s.id = f.source_id
       WHERE f.candidate_id = ?
       ORDER BY f.field, f.created_at DESC, f.rowid DESC`,
    )
    .all(candidateId);
  const facts: Fact[] = [];
  for (const row of rows) {
    const field = String(row.field);
    if (!isCanonicalField(field)) continue;
    const origin = String(row.origin);
    facts.push({
      id: String(row.id),
      candidateId: String(row.candidate_id),
      field: field as CanonicalField,
      value: String(row.value),
      origin: origin === "claimed" || origin === "demonstrated" ? origin : "imported",
      columnName: row.column_name == null ? null : String(row.column_name),
      sourceId: String(row.source_id),
      sourceName: String(row.source_name),
      createdAt: String(row.created_at),
    });
  }
  return facts;
}

export function candidateSourceNames(candidateId: string): string[] {
  return getDb()
    .prepare(
      `SELECT DISTINCT s.name AS name
       FROM facts f JOIN sources s ON s.id = f.source_id
       WHERE f.candidate_id = ?
       ORDER BY s.name COLLATE NOCASE`,
    )
    .all(candidateId)
    .map((row) => String(row.name));
}

export function workspaceSkills(workspaceId: string): string[] {
  const rows = getDb()
    .prepare(
      `SELECT skill, skill_norm FROM candidate_skills cs
       JOIN candidates c ON c.id = cs.candidate_id
       WHERE c.workspace_id = ?
       ORDER BY skill COLLATE NOCASE`,
    )
    .all(workspaceId);
  const seen = new Set<string>();
  const skills: string[] = [];
  for (const row of rows) {
    const norm = String(row.skill_norm);
    if (seen.has(norm)) continue;
    seen.add(norm);
    skills.push(String(row.skill));
  }
  return skills;
}

export function workspaceColleges(workspaceId: string): string[] {
  return getDb()
    .prepare(
      `SELECT DISTINCT college FROM candidates
       WHERE workspace_id = ? AND college IS NOT NULL AND college != ''
       ORDER BY college COLLATE NOCASE`,
    )
    .all(workspaceId)
    .map((row) => String(row.college));
}

export function recentCandidates(workspaceId: string, limit = 5): Candidate[] {
  return getDb()
    .prepare(
      `SELECT * FROM candidates WHERE workspace_id = ?
       ORDER BY updated_at DESC, full_name COLLATE NOCASE LIMIT ?`,
    )
    .all(workspaceId, limit)
    .map(mapCandidate);
}

export function listPools(workspaceId: string): Pool[] {
  return getDb()
    .prepare("SELECT * FROM pools WHERE workspace_id = ? ORDER BY created_at DESC")
    .all(workspaceId)
    .map(mapPool);
}

export function poolQuery(pool: Pool): CandidateQuery {
  try {
    const parsed = JSON.parse(pool.queryJson) as Partial<CandidateQuery>;
    const base = emptyQuery();
    return {
      ...base,
      q: typeof parsed.q === "string" ? parsed.q : "",
      yearFrom: typeof parsed.yearFrom === "string" ? parsed.yearFrom : "",
      yearTo: typeof parsed.yearTo === "string" ? parsed.yearTo : "",
      college: typeof parsed.college === "string" ? parsed.college : "",
      location: typeof parsed.location === "string" ? parsed.location : "",
      role: typeof parsed.role === "string" ? parsed.role : "",
      skills: Array.isArray(parsed.skills) ? parsed.skills.map(String).filter(Boolean) : [],
      skillMode: parsed.skillMode === "all" ? "all" : "any",
      github: Boolean(parsed.github),
      codeforces: Boolean(parsed.codeforces),
      portfolio: Boolean(parsed.portfolio),
      page: 1,
      pool: pool.id,
    };
  } catch {
    return { ...emptyQuery(), pool: pool.id };
  }
}

export function countForPool(workspaceId: string, pool: Pool): number {
  const query = poolQuery(pool);
  const { where, params } = buildWhere(workspaceId, query);
  const row = getDb().prepare(`SELECT COUNT(*) AS n FROM candidates c WHERE ${where}`).get(...params);
  return Number(row?.n ?? 0);
}

function buildWhere(workspaceId: string, query: CandidateQuery): { where: string; params: Array<string | number> } {
  const clauses = ["c.workspace_id = ?"];
  const params: Array<string | number> = [workspaceId];

  if (query.q) {
    const like = contains(query.q);
    clauses.push(
      `(c.full_name LIKE ? ESCAPE '\\' OR c.email LIKE ? ESCAPE '\\' OR c.college LIKE ? ESCAPE '\\' OR c.skills_text LIKE ? ESCAPE '\\' OR c.role LIKE ? ESCAPE '\\' OR c.location LIKE ? ESCAPE '\\' OR c.experience LIKE ? ESCAPE '\\' OR c.projects LIKE ? ESCAPE '\\')`,
    );
    params.push(like, like, like, like, like, like, like, like);
  }
  const yearFrom = Number(query.yearFrom);
  if (query.yearFrom && Number.isFinite(yearFrom)) {
    clauses.push("c.graduation_year >= ?");
    params.push(yearFrom);
  }
  const yearTo = Number(query.yearTo);
  if (query.yearTo && Number.isFinite(yearTo)) {
    clauses.push("c.graduation_year <= ?");
    params.push(yearTo);
  }
  if (query.college) {
    clauses.push("c.college LIKE ? ESCAPE '\\'");
    params.push(contains(query.college));
  }
  if (query.location) {
    clauses.push("c.location LIKE ? ESCAPE '\\'");
    params.push(contains(query.location));
  }
  if (query.role) {
    clauses.push("c.role LIKE ? ESCAPE '\\'");
    params.push(contains(query.role));
  }
  if (query.github) clauses.push("c.github IS NOT NULL AND trim(c.github) != ''");
  if (query.codeforces) clauses.push("c.codeforces IS NOT NULL AND trim(c.codeforces) != ''");
  if (query.portfolio) clauses.push("c.portfolio IS NOT NULL AND trim(c.portfolio) != ''");

  if (query.skills.length) {
    if (query.skillMode === "all") {
      for (const skill of query.skills) {
        const norms = expandSkillNorms(skill);
        clauses.push(
          `EXISTS (SELECT 1 FROM candidate_skills s WHERE s.candidate_id = c.id AND s.skill_norm IN (${placeholders(norms.length)}))`,
        );
        params.push(...norms);
      }
    } else {
      const norms = [...new Set(query.skills.flatMap((skill) => expandSkillNorms(skill)))];
      clauses.push(
        `EXISTS (SELECT 1 FROM candidate_skills s WHERE s.candidate_id = c.id AND s.skill_norm IN (${placeholders(norms.length)}))`,
      );
      params.push(...norms);
    }
  }

  return { where: clauses.join(" AND "), params };
}

function placeholders(count: number): string {
  return Array.from({ length: count }, () => "?").join(", ");
}

function contains(value: string): string {
  return `%${value.replace(/[\\%_]/g, (char) => `\\${char}`)}%`;
}
