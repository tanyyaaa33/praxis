"use client";

import { useActionState, useState } from "react";
import { replaceCsvSheet } from "@/server/source-actions";
import { parseCsv, tableFromGrid } from "@/lib/csv";
import { suggestMapping } from "@/lib/fields";
import { Button } from "@/components/ui";
import { ColumnMapper } from "@/components/column-mapper";

export function CsvReplace({ sourceId }: { sourceId: string }) {
  const [table, setTable] = useState<{ text: string; headers: string[]; rows: string[][] } | null>(null);
  const [readError, setReadError] = useState<string | null>(null);
  const [state, action, pending] = useActionState(
    (previous: { error: string | null }, formData: FormData) => replaceCsvSheet(sourceId, previous, formData),
    { error: null as string | null },
  );

  return (
    <div>
      <label className="block text-sm">
        <span className="mb-1.5 block">Replace with a new CSV</span>
        <input
          type="file"
          accept=".csv,text/csv"
          className="block text-sm"
          onChange={async (event) => {
            const file = event.target.files?.[0];
            if (!file) return;
            try {
              const text = await file.text();
              const parsed = tableFromGrid(parseCsv(text));
              setTable({ text, headers: parsed.headers, rows: parsed.rows });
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
        <form action={action} className="mt-4 space-y-4">
          <textarea name="csv" value={table.text} readOnly hidden />
          <ColumnMapper headers={table.headers} preview={table.rows.slice(0, 3)} initialMapping={suggestMapping(table.headers)} />
          {state.error ? <p className="text-sm text-danger">{state.error}</p> : null}
          <Button type="submit" disabled={pending}>
            {pending ? "Replacing…" : "Replace source"}
          </Button>
        </form>
      ) : null}
    </div>
  );
}
