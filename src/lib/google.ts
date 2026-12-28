import { getDb, mapGoogleAccount, type GoogleAccount } from "@/lib/db";

const SHEETS_SCOPE = "https://www.googleapis.com/auth/spreadsheets.readonly";

export function googleConfigured(): boolean {
  return Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);
}

export function appUrl(): string {
  return (process.env.APP_URL || "http://localhost:3000").replace(/\/$/, "");
}

export function redirectUri(): string {
  return `${appUrl()}/api/google/callback`;
}

export function googleAuthUrl(state: string): string {
  const params = new URLSearchParams({
    client_id: process.env.GOOGLE_CLIENT_ID || "",
    redirect_uri: redirectUri(),
    response_type: "code",
    access_type: "offline",
    prompt: "consent",
    include_granted_scopes: "true",
    scope: ["openid", "email", SHEETS_SCOPE].join(" "),
    state,
  });
  return `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`;
}

export function getGoogleAccount(userId: string): GoogleAccount | null {
  const row = getDb().prepare("SELECT * FROM google_accounts WHERE user_id = ?").get(userId);
  return row ? mapGoogleAccount(row) : null;
}

export function saveGoogleAccount(input: {
  userId: string;
  email: string | null;
  accessToken: string;
  refreshToken: string | null;
  expiresAt: number;
}) {
  const existing = getGoogleAccount(input.userId);
  const refreshToken = input.refreshToken || existing?.refreshToken || null;
  getDb()
    .prepare(
      `INSERT INTO google_accounts (user_id, email, access_token, refresh_token, expires_at)
       VALUES (?, ?, ?, ?, ?)
       ON CONFLICT(user_id) DO UPDATE SET
         email = excluded.email,
         access_token = excluded.access_token,
         refresh_token = excluded.refresh_token,
         expires_at = excluded.expires_at`,
    )
    .run(input.userId, input.email, input.accessToken, refreshToken, input.expiresAt);
}

export function disconnectGoogle(userId: string) {
  getDb().prepare("DELETE FROM google_accounts WHERE user_id = ?").run(userId);
}

export function parseSpreadsheetId(input: string): { id: string; gid: string | null } | null {
  const trimmed = input.trim();
  const fromUrl = trimmed.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
  const gidMatch = trimmed.match(/[?#&]gid=([0-9]+)/);
  const id = fromUrl?.[1] ?? (/^[a-zA-Z0-9-_]{20,}$/.test(trimmed) ? trimmed : null);
  if (!id) return null;
  return { id, gid: gidMatch?.[1] ?? null };
}

type TokenResponse = {
  access_token?: string;
  refresh_token?: string;
  expires_in?: number;
  id_token?: string;
  error?: string;
  error_description?: string;
};

export async function exchangeGoogleCode(code: string): Promise<{
  accessToken: string;
  refreshToken: string | null;
  expiresAt: number;
  email: string | null;
}> {
  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: process.env.GOOGLE_CLIENT_ID || "",
      client_secret: process.env.GOOGLE_CLIENT_SECRET || "",
      redirect_uri: redirectUri(),
      grant_type: "authorization_code",
    }),
  });
  const payload = (await response.json()) as TokenResponse;
  if (!response.ok || !payload.access_token) {
    throw new Error(payload.error_description || payload.error || "Google did not return an access token.");
  }
  return {
    accessToken: payload.access_token,
    refreshToken: payload.refresh_token ?? null,
    expiresAt: Date.now() + (payload.expires_in ?? 3600) * 1000,
    email: emailFromIdToken(payload.id_token),
  };
}

export async function accessTokenFor(userId: string): Promise<string> {
  const account = getGoogleAccount(userId);
  if (!account) throw new Error("Connect a Google account before reading a spreadsheet.");
  if (account.expiresAt > Date.now() + 30_000) return account.accessToken;
  if (!account.refreshToken) throw new Error("The Google connection expired. Connect it again.");
  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: process.env.GOOGLE_CLIENT_ID || "",
      client_secret: process.env.GOOGLE_CLIENT_SECRET || "",
      refresh_token: account.refreshToken,
      grant_type: "refresh_token",
    }),
  });
  const payload = (await response.json()) as TokenResponse;
  if (!response.ok || !payload.access_token) {
    throw new Error(payload.error_description || "Could not refresh the Google connection.");
  }
  const expiresAt = Date.now() + (payload.expires_in ?? 3600) * 1000;
  saveGoogleAccount({
    userId,
    email: account.email,
    accessToken: payload.access_token,
    refreshToken: account.refreshToken,
    expiresAt,
  });
  return payload.access_token;
}

export type SheetTab = { sheetId: number; title: string };

export async function fetchSpreadsheet(userId: string, spreadsheetId: string): Promise<{ title: string; sheets: SheetTab[] }> {
  const token = await accessTokenFor(userId);
  const response = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}?fields=properties.title,sheets.properties`,
    { headers: { Authorization: `Bearer ${token}` } },
  );
  const payload = (await response.json()) as {
    properties?: { title?: string };
    sheets?: { properties?: { sheetId?: number; title?: string } }[];
    error?: { message?: string };
  };
  if (!response.ok) {
    throw new Error(payload.error?.message || "Could not open that spreadsheet.");
  }
  const sheets = (payload.sheets ?? [])
    .map((sheet) => ({
      sheetId: sheet.properties?.sheetId ?? 0,
      title: sheet.properties?.title ?? "Sheet",
    }))
    .filter((sheet) => sheet.title);
  return { title: payload.properties?.title || "Untitled spreadsheet", sheets };
}

export async function fetchSheetValues(userId: string, spreadsheetId: string, sheetName: string): Promise<string[][]> {
  const token = await accessTokenFor(userId);
  const range = `'${sheetName.replace(/'/g, "''")}'`;
  const response = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(range)}`,
    { headers: { Authorization: `Bearer ${token}` } },
  );
  const payload = (await response.json()) as {
    values?: unknown[][];
    error?: { message?: string };
  };
  if (!response.ok) {
    throw new Error(payload.error?.message || "Could not read that sheet.");
  }
  return (payload.values ?? []).map((row) => row.map((cell) => (cell == null ? "" : String(cell))));
}

function emailFromIdToken(idToken: string | undefined): string | null {
  if (!idToken) return null;
  const parts = idToken.split(".");
  if (parts.length < 2) return null;
  try {
    const payload = JSON.parse(Buffer.from(parts[1], "base64url").toString("utf8")) as { email?: string };
    return payload.email ?? null;
  } catch {
    return null;
  }
}
