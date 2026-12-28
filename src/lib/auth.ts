import { createHmac, randomBytes, scrypt as scryptCb, timingSafeEqual } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { promisify } from "node:util";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getDb, mapUser, mapWorkspace, type User, type Workspace } from "@/lib/db";

const scrypt = promisify(scryptCb);
const COOKIE = "praxis_session";
const MAX_AGE = 60 * 60 * 24 * 14;

type SessionPayload = { uid: string; wid: string; exp: number };

function sessionSecret(): string {
  if (process.env.SESSION_SECRET && process.env.SESSION_SECRET.length >= 16) {
    return process.env.SESSION_SECRET;
  }
  const file = path.join(process.cwd(), "data", "session-secret");
  fs.mkdirSync(path.dirname(file), { recursive: true });
  if (fs.existsSync(file)) return fs.readFileSync(file, "utf8").trim();
  const generated = randomBytes(32).toString("hex");
  fs.writeFileSync(file, generated, { mode: 0o600 });
  return generated;
}

function sign(payload: SessionPayload): string {
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const sig = createHmac("sha256", sessionSecret()).update(body).digest("base64url");
  return `${body}.${sig}`;
}

function readToken(token: string | undefined | null, checkExpiry = false): SessionPayload | null {
  if (!token) return null;
  const [body, sig] = token.split(".");
  if (!body || !sig) return null;
  const expected = createHmac("sha256", sessionSecret()).update(body).digest("base64url");
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  try {
    const payload = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as SessionPayload;
    if (!payload.uid || !payload.wid || typeof payload.exp !== "number") return null;
    if (checkExpiry && payload.exp < Date.now()) return null;
    return payload;
  } catch {
    return null;
  }
}

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16).toString("hex");
  const derived = (await scrypt(password, salt, 64)) as Buffer;
  return `scrypt$${salt}$${derived.toString("hex")}`;
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [scheme, salt, hex] = stored.split("$");
  if (scheme !== "scrypt" || !salt || !hex) return false;
  const derived = (await scrypt(password, salt, 64)) as Buffer;
  const expected = Buffer.from(hex, "hex");
  if (derived.length !== expected.length) return false;
  return timingSafeEqual(derived, expected);
}

export async function setSession(userId: string, workspaceId: string) {
  const token = sign({ uid: userId, wid: workspaceId, exp: Date.now() + MAX_AGE * 1000 });
  const jar = await cookies();
  jar.set(COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: MAX_AGE,
  });
}

export async function clearSession() {
  const jar = await cookies();
  jar.delete(COOKIE);
}

export async function getSession(): Promise<SessionPayload | null> {
  return readSessionCookie();
}

export async function getRequestSession(): Promise<SessionPayload | null> {
  return readSessionCookie();
}

async function readSessionCookie(): Promise<SessionPayload | null> {
  const jar = await cookies();
  return readToken(jar.get(COOKIE)?.value);
}

export async function requireUser(): Promise<{ user: User; workspace: Workspace }> {
  const session = await getSession();
  if (!session) redirect("/login");
  const db = getDb();
  const userRow = db.prepare("SELECT * FROM users WHERE id = ?").get(session.uid);
  const workspaceRow = db.prepare("SELECT * FROM workspaces WHERE id = ?").get(session.wid);
  if (!userRow || !workspaceRow) redirect("/api/session/clear");
  const user = mapUser(userRow);
  const workspace = mapWorkspace(workspaceRow);
  if (workspace.ownerId !== user.id) redirect("/api/session/clear");
  return { user, workspace };
}

export function signOAuthState(userId: string): string {
  return sign({ uid: userId, wid: "google", exp: Date.now() + 10 * 60 * 1000 });
}

export function readOAuthState(token: string | null): string | null {
  const payload = readToken(token, true);
  if (!payload || payload.wid !== "google") return null;
  return payload.uid;
}
