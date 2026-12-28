export const FIELDS = [
  "full_name",
  "email",
  "phone",
  "role",
  "college",
  "degree",
  "graduation_year",
  "location",
  "skills",
  "experience",
  "projects",
  "github",
  "portfolio",
  "codeforces",
  "resume_url",
  "notes",
] as const;

export type CanonicalField = (typeof FIELDS)[number];

export const FIELD_LABELS: Record<CanonicalField, string> = {
  full_name: "Full name",
  email: "Email",
  phone: "Phone",
  role: "Role",
  college: "College",
  degree: "Degree",
  graduation_year: "Graduation year",
  location: "Location",
  skills: "Skills",
  experience: "Experience",
  projects: "Projects",
  github: "GitHub",
  portfolio: "Portfolio",
  codeforces: "Codeforces",
  resume_url: "Resume",
  notes: "Notes",
};

export const FIELD_GROUPS: {
  title: string;
  fields: CanonicalField[];
}[] = [
  {
    title: "Identity",
    fields: ["full_name", "email", "phone", "role", "location"],
  },
  {
    title: "Education",
    fields: ["college", "degree", "graduation_year"],
  },
  {
    title: "Technical footprint",
    fields: ["skills", "experience", "projects"],
  },
  {
    title: "Links",
    fields: ["github", "portfolio", "codeforces", "resume_url"],
  },
  {
    title: "Notes",
    fields: ["notes"],
  },
];

const HEADER_ALIASES: Record<CanonicalField, string[]> = {
  full_name: ["name", "fullname", "candidatename", "applicant", "applicantname", "studentname"],
  email: ["email", "emailaddress", "mail", "emailid"],
  phone: ["phone", "mobile", "phonenumber", "contact", "contactnumber"],
  role: ["role", "position", "job", "appliedfor", "applicationrole", "opening"],
  college: ["college", "university", "school", "institute", "campus", "collegename"],
  degree: ["degree", "qualification", "major", "branch"],
  graduation_year: ["graduationyear", "gradyear", "batch", "passingyear", "yearofgraduation", "yog"],
  location: ["location", "city", "basedin", "currentlocation"],
  skills: ["skills", "skill", "technologies", "technology", "techstack", "tech", "languages", "programminglanguages"],
  experience: ["experience", "workexperience", "internship", "internships", "summary"],
  projects: ["projects", "project", "personalprojects", "projectexperience"],
  github: ["github", "githuburl", "githubprofile", "githublink"],
  portfolio: ["portfolio", "website", "personalwebsite", "portfoliourl"],
  codeforces: ["codeforces", "codeforceshandle", "codeforcesprofile", "competitiveprogramming"],
  resume_url: ["resume", "cv", "resumeurl", "cvlink", "resumelink"],
  notes: ["notes", "comments", "note", "recruitercomments", "comment"],
};

export function normalizeHeader(header: string): string {
  return header.toLowerCase().replace(/[^a-z0-9+#]/g, "");
}

export function matchHeader(header: string): CanonicalField | null {
  const norm = normalizeHeader(header);
  if (!norm) return null;
  for (const field of FIELDS) {
    if (HEADER_ALIASES[field].includes(norm)) return field;
  }
  return null;
}

export function suggestMapping(headers: string[]): Record<string, CanonicalField | ""> {
  const used = new Set<CanonicalField>();
  const mapping: Record<string, CanonicalField | ""> = {};
  for (const header of headers) {
    const field = matchHeader(header);
    if (field && !used.has(field)) {
      mapping[header] = field;
      used.add(field);
    } else {
      mapping[header] = "";
    }
  }
  return mapping;
}

export function isCanonicalField(value: string): value is CanonicalField {
  return (FIELDS as readonly string[]).includes(value);
}

export function normalizeEmail(value: string | undefined | null): string | null {
  if (!value) return null;
  const email = value.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return null;
  return email;
}

export function parseYear(value: string | undefined | null): number | null {
  if (!value) return null;
  const match = value.match(/\b(19|20)\d{2}\b/);
  if (!match) return null;
  const year = Number(match[0]);
  if (year < 1970 || year > 2040) return null;
  return year;
}

export function normSkill(value: string): string {
  return value.toLowerCase().replace(/\s+/g, " ").trim();
}

const SKILL_GROUPS: string[][] = [
  ["javascript", "js"],
  ["typescript", "ts"],
  ["postgresql", "postgres"],
  ["kubernetes", "k8s"],
  ["golang", "go"],
  ["c++", "cpp", "cplusplus"],
  ["c#", "csharp", "cs"],
  ["node.js", "nodejs", "node"],
  ["react", "reactjs"],
  ["golang", "go"],
];

export function expandSkillNorms(skill: string): string[] {
  const norm = normSkill(skill);
  const group = SKILL_GROUPS.find((entry) => entry.includes(norm));
  return group ? [...group] : [norm];
}

export function splitSkills(raw: string): string[] {
  const parts = raw
    .split(/[,;|/·•\n]|(?:\s+and\s+)/i)
    .map((part) => part.trim())
    .filter((part) => part.length > 0 && part.length <= 48);
  const seen = new Set<string>();
  const skills: string[] = [];
  for (const part of parts) {
    const norm = normSkill(part);
    if (!norm || seen.has(norm)) continue;
    seen.add(norm);
    skills.push(part);
  }
  return skills;
}

export function externalLink(field: CanonicalField, value: string): string | null {
  const trimmed = value.trim();
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  if (field === "github" && /^[A-Za-z0-9-]+$/.test(trimmed)) {
    return `https://github.com/${trimmed}`;
  }
  if (field === "codeforces" && /^[A-Za-z0-9_-]+$/.test(trimmed)) {
    return `https://codeforces.com/profile/${trimmed}`;
  }
  return null;
}
