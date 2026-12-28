"use server";

import { randomUUID } from "node:crypto";
import { redirect } from "next/navigation";
import { hashPassword, setSession, verifyPassword, clearSession } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { normalizeEmail } from "@/lib/fields";
import { importSample } from "@/lib/import";

export type AuthState = { error: string | null };

export async function signup(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const name = String(formData.get("name") ?? "").trim().replace(/\s+/g, " ");
  const email = normalizeEmail(String(formData.get("email") ?? ""));
  const password = String(formData.get("password") ?? "");
  const workspaceName = String(formData.get("workspace") ?? "").trim().replace(/\s+/g, " ");
  const includeSample = formData.get("sample") === "on";

  if (name.length < 2 || name.length > 80) return { error: "Enter your name." };
  if (!email) return { error: "Enter a valid email." };
  if (password.length < 8) return { error: "Use at least 8 characters for the password." };
  if (workspaceName.length > 80) return { error: "Workspace name is too long." };

  const db = getDb();
  const existing = db.prepare("SELECT id FROM users WHERE email = ?").get(email);
  if (existing) return { error: "An account with that email already exists." };

  const userId = randomUUID();
  const workspaceId = randomUUID();
  const now = new Date().toISOString();
  const passwordHash = await hashPassword(password);
  const resolvedWorkspace = workspaceName || `${name.split(" ")[0]}'s workspace`;

  db.exec("BEGIN");
  try {
    db.prepare("INSERT INTO users (id, email, name, password_hash, created_at) VALUES (?, ?, ?, ?, ?)").run(
      userId,
      email,
      name,
      passwordHash,
      now,
    );
    db.prepare("INSERT INTO workspaces (id, name, owner_id, created_at) VALUES (?, ?, ?, ?)").run(
      workspaceId,
      resolvedWorkspace,
      userId,
      now,
    );
    db.exec("COMMIT");
  } catch (error) {
    db.exec("ROLLBACK");
    if (error instanceof Error && error.message.includes("UNIQUE")) {
      return { error: "An account with that email already exists." };
    }
    throw error;
  }

  if (includeSample) {
    try {
      importSample(workspaceId);
    } catch (error) {
      console.error("Sample import failed", error);
    }
  }

  await setSession(userId, workspaceId);
  redirect("/home");
}

export async function login(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const email = normalizeEmail(String(formData.get("email") ?? ""));
  const password = String(formData.get("password") ?? "");
  if (!email || !password) return { error: "Enter your email and password." };

  const row = getDb().prepare("SELECT * FROM users WHERE email = ?").get(email);
  if (!row || !(await verifyPassword(password, String(row.password_hash)))) {
    return { error: "That email and password do not match." };
  }
  const workspace = getDb().prepare("SELECT id FROM workspaces WHERE owner_id = ? ORDER BY created_at ASC LIMIT 1").get(String(row.id));
  if (!workspace) return { error: "This account has no workspace." };
  await setSession(String(row.id), String(workspace.id));
  redirect("/home");
}

export async function logout() {
  await clearSession();
  redirect("/");
}
