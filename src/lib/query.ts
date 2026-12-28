export type CandidateQuery = {
  q: string;
  yearFrom: string;
  yearTo: string;
  college: string;
  location: string;
  role: string;
  skills: string[];
  skillMode: "any" | "all";
  github: boolean;
  codeforces: boolean;
  portfolio: boolean;
  page: number;
  pool: string;
};

type RawSearch = Record<string, string | string[] | undefined>;

function first(value: string | string[] | undefined): string {
  if (Array.isArray(value)) return value[0] ?? "";
  return value ?? "";
}

export function emptyQuery(): CandidateQuery {
  return {
    q: "",
    yearFrom: "",
    yearTo: "",
    college: "",
    location: "",
    role: "",
    skills: [],
    skillMode: "any",
    github: false,
    codeforces: false,
    portfolio: false,
    page: 1,
    pool: "",
  };
}

export function parseQuery(raw: RawSearch): CandidateQuery {
  const skills = first(raw.skills)
    .split(",")
    .map((skill) => skill.trim())
    .filter(Boolean);
  const page = Number(first(raw.page) || "1");
  return {
    q: first(raw.q).trim(),
    yearFrom: first(raw.yearFrom).trim(),
    yearTo: first(raw.yearTo).trim(),
    college: first(raw.college).trim(),
    location: first(raw.location).trim(),
    role: first(raw.role).trim(),
    skills,
    skillMode: first(raw.skillMode) === "all" ? "all" : "any",
    github: first(raw.github) === "1",
    codeforces: first(raw.codeforces) === "1",
    portfolio: first(raw.portfolio) === "1",
    page: Number.isFinite(page) && page > 0 ? Math.floor(page) : 1,
    pool: first(raw.pool).trim(),
  };
}

export function serializeQuery(query: CandidateQuery, opts?: { includePage?: boolean; includePool?: boolean }): string {
  const params = new URLSearchParams();
  if (query.q) params.set("q", query.q);
  if (query.yearFrom) params.set("yearFrom", query.yearFrom);
  if (query.yearTo) params.set("yearTo", query.yearTo);
  if (query.college) params.set("college", query.college);
  if (query.location) params.set("location", query.location);
  if (query.role) params.set("role", query.role);
  if (query.skills.length) params.set("skills", query.skills.join(","));
  if (query.skillMode === "all" && query.skills.length) params.set("skillMode", "all");
  if (query.github) params.set("github", "1");
  if (query.codeforces) params.set("codeforces", "1");
  if (query.portfolio) params.set("portfolio", "1");
  if (opts?.includePage && query.page > 1) params.set("page", String(query.page));
  if (opts?.includePool && query.pool) params.set("pool", query.pool);
  return params.toString();
}

export function queryIsActive(query: CandidateQuery): boolean {
  return Boolean(
    query.q ||
      query.yearFrom ||
      query.yearTo ||
      query.college ||
      query.location ||
      query.role ||
      query.skills.length ||
      query.github ||
      query.codeforces ||
      query.portfolio,
  );
}

export function describeQuery(query: CandidateQuery): string {
  const parts: string[] = [];
  if (query.q) parts.push(`“${query.q}”`);
  if (query.role) parts.push(`Role contains ${query.role}`);
  if (query.yearFrom && query.yearTo) parts.push(`Graduation ${query.yearFrom}–${query.yearTo}`);
  else if (query.yearFrom) parts.push(`Graduation from ${query.yearFrom}`);
  else if (query.yearTo) parts.push(`Graduation through ${query.yearTo}`);
  if (query.college) parts.push(`College contains ${query.college}`);
  if (query.location) parts.push(`Location contains ${query.location}`);
  if (query.skills.length) {
    const joiner = query.skillMode === "all" ? " and " : " or ";
    parts.push(query.skills.join(joiner));
  }
  if (query.github) parts.push("GitHub link on file");
  if (query.codeforces) parts.push("Codeforces link on file");
  if (query.portfolio) parts.push("Portfolio link on file");
  return parts.join(" · ") || "All applicants";
}
