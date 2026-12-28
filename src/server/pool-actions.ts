"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { parseQuery, serializeQuery } from "@/lib/query";

export async function savePool(_prev: { error: string | null }, formData: FormData): Promise<{ error: string | null }> {
  const { workspace } = await requireUser();
  const name = String(formData.get("name") ?? "").trim().replace(/\s+/g, " ");
  if (name.length < 2 || name.length > 80) return { error: "Name the pool in a few words." };
  const query = parseQuery({
    q: String(formData.get("q") ?? ""),
    yearFrom: String(formData.get("yearFrom") ?? ""),
    yearTo: String(formData.get("yearTo") ?? ""),
    college: String(formData.get("college") ?? ""),
    location: String(formData.get("location") ?? ""),
    role: String(formData.get("role") ?? ""),
    skills: String(formData.get("skills") ?? ""),
    skillMode: String(formData.get("skillMode") ?? ""),
    github: String(formData.get("github") ?? ""),
    codeforces: String(formData.get("codeforces") ?? ""),
    portfolio: String(formData.get("portfolio") ?? ""),
  });
  const count = getDb().prepare("SELECT COUNT(*) AS n FROM pools WHERE workspace_id = ?").get(workspace.id);
  if (Number(count?.n ?? 0) >= 100) return { error: "This workspace already has 100 pools." };

  const id = randomUUID();
  getDb()
    .prepare("INSERT INTO pools (id, workspace_id, name, query_json, created_at) VALUES (?, ?, ?, ?, ?)")
    .run(id, workspace.id, name, JSON.stringify({ ...query, page: 1, pool: id }), new Date().toISOString());
  revalidatePath("/pools");
  revalidatePath("/home");
  const search = serializeQuery({ ...query, pool: id, page: 1 }, { includePool: true });
  redirect(search ? `/candidates?${search}&saved=1` : "/candidates?saved=1");
}

export async function deletePool(poolId: string) {
  const { workspace } = await requireUser();
  getDb().prepare("DELETE FROM pools WHERE id = ? AND workspace_id = ?").run(poolId, workspace.id);
  revalidatePath("/pools");
  revalidatePath("/home");
  redirect("/pools");
}
