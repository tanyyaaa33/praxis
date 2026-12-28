"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { getSource, listSources, sourceSnapshot } from "@/lib/candidates";
import { parseCsv, tableFromGrid } from "@/lib/csv";
import { suggestMapping, isCanonicalField } from "@/lib/fields";
import { disconnectGoogle, fetchSheetValues, fetchSpreadsheet, parseSpreadsheetId } from "@/lib/google";
import { importSample, importTable, markSourceError, removeSource } from "@/lib/import";

export type SheetPreview = {
  spreadsheetId: string;
  title: string;
  sheets: { sheetId: number; title: string }[];
  sheetName: string;
  headers: string[];
  preview: string[][];
  mapping: Record<string, string>;
};

function revalidateWorkspace() {
  revalidatePath("/home");
  revalidatePath("/candidates");
  revalidatePath("/sources");
  revalidatePath("/pools");
}

function mappingFromForm(formData: FormData): Record<string, string> {
  const mapping: Record<string, string> = {};
  for (let index = 0; index < 60; index += 1) {
    const header = formData.get(`header:${index}`);
    if (typeof header !== "string") continue;
    const field = String(formData.get(`field:${index}`) ?? "");
    mapping[header] = field === "" || isCanonicalField(field) ? field : "";
  }
  return mapping;
}

export async function loadSampleSheet(): Promise<void> {
  const { workspace } = await requireUser();
  importSample(workspace.id);
  revalidateWorkspace();
  redirect("/candidates");
}

export async function importCsvSheet(_prev: { error: string | null }, formData: FormData): Promise<{ error: string | null }> {
  const { workspace } = await requireUser();
  const text = String(formData.get("csv") ?? "");
  const name = String(formData.get("name") ?? "").trim() || "Uploaded spreadsheet";
  if (!text.trim()) return { error: "Choose a CSV file." };
  if (text.length > 3_500_000) return { error: "That file is too large for this version. Split it under a few megabytes." };

  let table: { headers: string[]; rows: string[][] };
  try {
    table = tableFromGrid(parseCsv(text));
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Could not read that CSV." };
  }
  if (table.rows.length > 5000) return { error: "Import up to 5,000 applicants at a time." };

  try {
    const result = importTable({
      workspaceId: workspace.id,
      kind: "csv",
      name,
      headers: table.headers,
      rows: table.rows,
      mapping: mappingFromForm(formData),
    });
    revalidateWorkspace();
    redirect(`/sources/${result.sourceId}`);
  } catch (error) {
    if (isRedirect(error)) throw error;
    return { error: error instanceof Error ? error.message : "Import failed." };
  }
}

export async function replaceCsvSheet(
  sourceId: string,
  _prev: { error: string | null },
  formData: FormData,
): Promise<{ error: string | null }> {
  const { workspace } = await requireUser();
  const source = getSource(workspace.id, sourceId);
  if (!source || source.kind === "google_sheet") return { error: "This source does not take a CSV upload." };
  const text = String(formData.get("csv") ?? "");
  if (!text.trim()) return { error: "Choose a CSV file." };
  let table: { headers: string[]; rows: string[][] };
  try {
    table = tableFromGrid(parseCsv(text));
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Could not read that CSV." };
  }
  try {
    importTable({
      workspaceId: workspace.id,
      sourceId,
      kind: source.kind,
      name: source.name,
      headers: table.headers,
      rows: table.rows,
      mapping: mappingFromForm(formData),
    });
    revalidateWorkspace();
    redirect(`/sources/${sourceId}`);
  } catch (error) {
    if (isRedirect(error)) throw error;
    return { error: error instanceof Error ? error.message : "Import failed." };
  }
}

export async function previewGoogleSheet(formData: FormData): Promise<{ error: string } | { preview: SheetPreview }> {
  const { user } = await requireUser();
  const parsed = parseSpreadsheetId(String(formData.get("url") ?? ""));
  if (!parsed) return { error: "Paste a Google Sheets link." };
  const requested = String(formData.get("sheet") ?? "").trim();
  try {
    const spreadsheet = await fetchSpreadsheet(user.id, parsed.id);
    const sheetName =
      spreadsheet.sheets.find((sheet) => sheet.title === requested)?.title ||
      spreadsheet.sheets.find((sheet) => String(sheet.sheetId) === parsed.gid)?.title ||
      spreadsheet.sheets[0]?.title;
    if (!sheetName) return { error: "That spreadsheet has no tabs." };
    const values = await fetchSheetValues(user.id, parsed.id, sheetName);
    const table = tableFromGrid(values);
    return {
      preview: {
        spreadsheetId: parsed.id,
        title: spreadsheet.title,
        sheets: spreadsheet.sheets,
        sheetName,
        headers: table.headers,
        preview: table.rows.slice(0, 4),
        mapping: suggestMapping(table.headers),
      },
    };
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Could not read that spreadsheet." };
  }
}

export async function importGoogleSheet(_prev: { error: string | null }, formData: FormData): Promise<{ error: string | null }> {
  const { user, workspace } = await requireUser();
  const spreadsheetId = String(formData.get("spreadsheetId") ?? "");
  const sheetName = String(formData.get("sheetName") ?? "");
  const title = String(formData.get("title") ?? "").trim() || "Google Sheet";
  if (!spreadsheetId || !sheetName) return { error: "Choose a spreadsheet tab first." };
  try {
    const values = await fetchSheetValues(user.id, spreadsheetId, sheetName);
    const table = tableFromGrid(values);
    if (table.rows.length > 5000) return { error: "Import up to 5,000 applicants at a time." };
    const existing = listSources(workspace.id).find(
      (source) => source.kind === "google_sheet" && source.spreadsheetId === spreadsheetId && source.sheetName === sheetName,
    );
    const result = importTable({
      workspaceId: workspace.id,
      sourceId: existing?.id,
      kind: "google_sheet",
      name: existing?.name || title,
      headers: table.headers,
      rows: table.rows,
      mapping: mappingFromForm(formData),
      spreadsheetId,
      sheetName,
    });
    revalidateWorkspace();
    redirect(`/sources/${result.sourceId}`);
  } catch (error) {
    if (isRedirect(error)) throw error;
    return { error: error instanceof Error ? error.message : "Import failed." };
  }
}

export async function resyncSource(sourceId: string) {
  const { user, workspace } = await requireUser();
  const source = getSource(workspace.id, sourceId);
  if (!source) redirect("/sources");
  try {
    if (source.kind === "sample") {
      importSample(workspace.id);
    } else if (source.kind === "csv") {
      const rows = sourceSnapshot(sourceId);
      importTable({
        workspaceId: workspace.id,
        sourceId,
        kind: "csv",
        name: source.name,
        headers: source.headers,
        rows,
        mapping: source.mapping,
      });
    } else {
      if (!source.spreadsheetId || !source.sheetName) throw new Error("This source is missing its spreadsheet link.");
      const values = await fetchSheetValues(user.id, source.spreadsheetId, source.sheetName);
      const table = tableFromGrid(values);
      importTable({
        workspaceId: workspace.id,
        sourceId,
        kind: "google_sheet",
        name: source.name,
        headers: table.headers,
        rows: table.rows,
        mapping: remapToNewHeaders(source.headers, source.mapping, table.headers),
        spreadsheetId: source.spreadsheetId,
        sheetName: source.sheetName,
      });
    }
  } catch (error) {
    if (isRedirect(error)) throw error;
    markSourceError(sourceId, error instanceof Error ? error.message : "Sync failed.");
  }
  revalidateWorkspace();
  redirect(`/sources/${sourceId}`);
}

export async function disconnectGoogleAccount() {
  const { user } = await requireUser();
  disconnectGoogle(user.id);
  revalidatePath("/sources");
  redirect("/sources/new");
}

export async function deleteSource(sourceId: string) {
  const { workspace } = await requireUser();
  removeSource(workspace.id, sourceId);
  revalidateWorkspace();
  redirect("/sources");
}

function remapToNewHeaders(
  previousHeaders: string[],
  mapping: Record<string, string>,
  nextHeaders: string[],
): Record<string, string> {
  const next: Record<string, string> = {};
  const used = new Set<string>();
  for (const header of nextHeaders) {
    const exact = mapping[header];
    if (exact && !used.has(exact)) {
      next[header] = exact;
      used.add(exact);
      continue;
    }
    const index = previousHeaders.indexOf(header);
    if (index >= 0) {
      const field = mapping[previousHeaders[index]];
      if (field && !used.has(field)) {
        next[header] = field;
        used.add(field);
        continue;
      }
    }
    next[header] = "";
  }
  const suggested = suggestMapping(nextHeaders);
  for (const header of nextHeaders) {
    if (next[header]) continue;
    const field = suggested[header];
    if (field && !used.has(field)) {
      next[header] = field;
      used.add(field);
    }
  }
  return next;
}

function isRedirect(error: unknown): boolean {
  return typeof error === "object" && error !== null && "digest" in error && String((error as { digest: unknown }).digest).startsWith("NEXT_REDIRECT");
}
