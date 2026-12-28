"use client";

import { useActionState, useState, useTransition } from "react";
import { importCsvSheet, importGoogleSheet, loadSampleSheet, previewGoogleSheet, type SheetPreview } from "@/server/source-actions";
import { parseCsv, tableFromGrid } from "@/lib/csv";
import { suggestMapping } from "@/lib/fields";
import { Button, Field, TextInput } from "@/components/ui";
import { ColumnMapper } from "@/components/column-mapper";

export function ImportWizard({
  googleConfigured,
  googleEmail,
  notice,
  hasSample,
}: {
  googleConfigured: boolean;
  googleEmail: string | null;
  notice: string | null;
  hasSample: boolean;
}) {
  return (
    <div className="space-y-10">
      {notice ? <p className="border border-line bg-raised px-4 py-3 text-sm">{notice}</p> : null}
      <CsvImport />
      <GoogleImport configured={googleConfigured} email={googleEmail} />
      <section className="border-t border-line pt-8">
        <h2 className="font-serif text-2xl">Sample sheet</h2>
        <p className="mt-2 max-w-xl text-sm leading-6 text-muted">
          Eighteen fictional applicants, with colleges, years, skills, and links. Useful for trying filters before a real sheet is connected.
          {hasSample ? " Loading it again refreshes the sample source." : ""}
        </p>
        <form action={loadSampleSheet} className="mt-4">
          <Button type="submit" variant="line">
            {hasSample ? "Reload sample sheet" : "Load sample sheet"}
          </Button>
        </form>
      </section>
    </div>
  );
}

function CsvImport() {
  const [table, setTable] = useState<{ name: string; text: string; headers: string[]; rows: string[][] } | null>(null);
  const [readError, setReadError] = useState<string | null>(null);
  const [state, action, pending] = useActionState(importCsvSheet, { error: null });

  return (
    <section>
      <h2 className="font-serif text-2xl">Upload a CSV</h2>
      <p className="mt-2 max-w-xl text-sm leading-6 text-muted">
        Export the applicant spreadsheet you already use. Praxis reads the header row and asks how each column should be stored.
      </p>
      <label className="mt-4 block text-sm">
        <span className="mb-1.5 block">CSV file</span>
        <input
          type="file"
          accept=".csv,text/csv"
          className="block w-full text-sm"
          onChange={async (event) => {
            const file = event.target.files?.[0];
            if (!file) return;
            const text = await file.text();
            try {
              const parsed = tableFromGrid(parseCsv(text));
              setTable({
                name: file.name.replace(/\.csv$/i, ""),
                text,
                headers: parsed.headers,
                rows: parsed.rows,
              });
              setReadError(null);
            } catch (error) {
              setTable(null);
              setReadError(error instanceof Error ? error.message : "Could not read that file.");
            }
          }}
        />
      </label>
      {readError ? <p className="mt-2 text-sm text-danger">{readError}</p> : null}
      {table ? (
        <form action={action} className="mt-5 space-y-4">
          <Field label="Source name">
            <TextInput name="name" defaultValue={table.name} required maxLength={120} />
          </Field>
          <textarea name="csv" value={table.text} readOnly hidden />
          <ColumnMapper headers={table.headers} preview={table.rows.slice(0, 4)} initialMapping={suggestMapping(table.headers)} />
          {state.error ? <p className="text-sm text-danger">{state.error}</p> : null}
          <Button type="submit" disabled={pending}>
            {pending ? "Importing…" : `Import ${table.rows.length} rows`}
          </Button>
        </form>
      ) : null}
    </section>
  );
}

function GoogleImport({ configured, email }: { configured: boolean; email: string | null }) {
  const [preview, setPreview] = useState<SheetPreview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const [state, action, importing] = useActionState(importGoogleSheet, { error: null });

  if (!configured) {
    return (
      <section className="border-t border-line pt-8">
        <h2 className="font-serif text-2xl">Google Sheets</h2>
        <p className="mt-2 max-w-xl text-sm leading-6 text-muted">
          Add GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET to connect a live sheet. CSV import works without them. The redirect URI is
          /api/google/callback on this site.
        </p>
      </section>
    );
  }

  return (
    <section className="border-t border-line pt-8">
      <h2 className="font-serif text-2xl">Google Sheets</h2>
      <p className="mt-2 max-w-xl text-sm leading-6 text-muted">
        {email ? `Connected as ${email}. ` : "Connect the Google account that can open the spreadsheet. "}
        Praxis requests read-only access and stores the sheet as a source you can sync again.
      </p>
      <div className="mt-4">
        {email ? (
          <a href="/api/google/start" className="text-sm underline-offset-4 hover:underline">
            Connect a different Google account
          </a>
        ) : (
          <a href="/api/google/start" className="inline-flex h-10 items-center rounded-md bg-ink px-3.5 text-sm text-paper">
            Connect Google
          </a>
        )}
      </div>
      {email ? (
        <form
          className="mt-5 flex flex-wrap items-end gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            const formData = new FormData(event.currentTarget);
            startTransition(async () => {
              const result = await previewGoogleSheet(formData);
              if ("error" in result) {
                setError(result.error);
                setPreview(null);
                return;
              }
              setError(null);
              setPreview(result.preview);
            });
          }}
        >
          <label className="min-w-[260px] flex-1 text-sm">
            <span className="mb-1.5 block">Spreadsheet link</span>
            <TextInput name="url" placeholder="https://docs.google.com/spreadsheets/d/…" required />
          </label>
          <Button type="submit" variant="line" disabled={pending}>
            {pending ? "Reading…" : "Read sheet"}
          </Button>
        </form>
      ) : null}
      {error ? <p className="mt-3 text-sm text-danger">{error}</p> : null}
      {preview ? (
        <form action={action} className="mt-5 space-y-4">
          <input type="hidden" name="spreadsheetId" value={preview.spreadsheetId} />
          <input type="hidden" name="title" value={preview.title} />
          <Field label="Tab">
            <select
              name="sheetName"
              defaultValue={preview.sheetName}
              className="h-10 w-full max-w-sm rounded-md border border-line bg-raised px-3 text-sm"
              onChange={(event) => {
                const formData = new FormData();
                formData.set("url", preview.spreadsheetId);
                formData.set("sheet", event.target.value);
                startTransition(async () => {
                  const result = await previewGoogleSheet(formData);
                  if ("error" in result) {
                    setError(result.error);
                    return;
                  }
                  setPreview(result.preview);
                });
              }}
            >
              {preview.sheets.map((sheet) => (
                <option key={sheet.sheetId} value={sheet.title}>
                  {sheet.title}
                </option>
              ))}
            </select>
          </Field>
          <ColumnMapper
            key={`${preview.spreadsheetId}:${preview.sheetName}`}
            headers={preview.headers}
            preview={preview.preview}
            initialMapping={preview.mapping}
          />
          {state.error ? <p className="text-sm text-danger">{state.error}</p> : null}
          <Button type="submit" disabled={importing}>
            {importing ? "Importing…" : "Import this sheet"}
          </Button>
        </form>
      ) : null}
    </section>
  );
}
