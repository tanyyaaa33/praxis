import { getRequestSession } from "@/lib/auth";
import { listAllMatching } from "@/lib/candidates";
import { toCsv } from "@/lib/csv";
import { getDb, mapWorkspace } from "@/lib/db";
import { parseQuery } from "@/lib/query";
import { NextResponse } from "next/server";

export async function GET(request: Request) {
  const session = await getRequestSession();
  if (!session) return NextResponse.redirect(new URL("/login", request.url));
  const workspaceRow = getDb().prepare("SELECT * FROM workspaces WHERE id = ?").get(session.wid);
  if (!workspaceRow || mapWorkspace(workspaceRow).ownerId !== session.uid) {
    return NextResponse.redirect(new URL("/login", request.url));
  }
  const url = new URL(request.url);
  const query = parseQuery(Object.fromEntries(url.searchParams.entries()));
  const candidates = listAllMatching(session.wid, query);
  const header = [
    "Name",
    "Email",
    "Phone",
    "Role",
    "College",
    "Degree",
    "Graduation year",
    "Location",
    "Skills",
    "Experience",
    "Projects",
    "GitHub",
    "Portfolio",
    "Codeforces",
    "Resume",
    "Notes",
  ];
  const rows = candidates.map((candidate) => [
    candidate.fullName,
    candidate.email ?? "",
    candidate.phone ?? "",
    candidate.role ?? "",
    candidate.college ?? "",
    candidate.degree ?? "",
    candidate.graduationYear == null ? "" : String(candidate.graduationYear),
    candidate.location ?? "",
    candidate.skillsText ?? "",
    candidate.experience ?? "",
    candidate.projects ?? "",
    candidate.github ?? "",
    candidate.portfolio ?? "",
    candidate.codeforces ?? "",
    candidate.resumeUrl ?? "",
    candidate.notes ?? "",
  ]);
  const csv = toCsv([header, ...rows]);
  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": "attachment; filename=\"praxis-applicants.csv\"",
    },
  });
}
