import Link from "next/link";
import { notFound } from "next/navigation";
import { ConfirmForm } from "@/components/confirm-form";
import { CsvReplace } from "@/components/csv-replace";
import { Button } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { getSource, sourceSnapshot } from "@/lib/candidates";
import { FIELD_LABELS, isCanonicalField } from "@/lib/fields";
import { formatWhen, sourceKindLabel } from "@/lib/format";
import { deleteSource, resyncSource } from "@/server/source-actions";

export const instant = false;

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { workspace } = await requireUser();
  const source = getSource(workspace.id, (await params).id);
  return { title: source?.name ?? "Source" };
}

export default async function SourcePage({ params }: { params: Promise<{ id: string }> }) {
  const { workspace } = await requireUser();
  const source = getSource(workspace.id, (await params).id);
  if (!source) notFound();
  const snapshot = sourceSnapshot(source.id).slice(0, 5);
  const mapped = source.headers.filter((header) => source.mapping[header]);

  return (
    <div className="mx-auto max-w-4xl">
      <Link href="/sources" className="text-sm text-muted underline-offset-4 hover:underline">
        All sources
      </Link>
      <h1 className="mt-4 font-serif text-4xl tracking-tight">{source.name}</h1>
      <p className="mt-2 text-sm text-muted">
        {sourceKindLabel(source.kind)} · {source.rowCount} applicants on the last sync · {formatWhen(source.lastSyncedAt)}
      </p>
      {source.lastError ? <p className="mt-3 text-sm text-danger">{source.lastError}</p> : null}
      {source.spreadsheetId ? (
        <p className="mt-3 text-sm">
          <a
            className="underline underline-offset-4"
            href={`https://docs.google.com/spreadsheets/d/${source.spreadsheetId}/edit`}
            target="_blank"
            rel="noreferrer"
          >
            Open in Google Sheets{source.sheetName ? ` · ${source.sheetName}` : ""}
          </a>
        </p>
      ) : null}

      <div className="mt-6 flex flex-wrap gap-2">
        <form action={resyncSource.bind(null, source.id)}>
          <Button type="submit" variant="line">
            Sync again
          </Button>
        </form>
        <ConfirmForm
          action={deleteSource.bind(null, source.id)}
          message="Remove this source? Applicants who only came from it are removed. Facts it added to shared applicants are removed."
        >
          <Button type="submit" variant="danger">
            Remove source
          </Button>
        </ConfirmForm>
      </div>

      <section className="mt-10">
        <h2 className="font-serif text-2xl">Column mapping</h2>
        {mapped.length === 0 ? (
          <p className="mt-3 text-sm text-muted">No columns are mapped.</p>
        ) : (
          <ul className="mt-4 divide-y divide-line border-y border-line text-sm">
            {mapped.map((header) => {
              const field = source.mapping[header];
              return (
                <li key={header} className="flex justify-between gap-4 py-2">
                  <span>{header}</span>
                  <span className="text-muted">{field && isCanonicalField(field) ? FIELD_LABELS[field] : "Ignore"}</span>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {snapshot.length ? (
        <section className="mt-10">
          <h2 className="font-serif text-2xl">Last imported rows</h2>
          <div className="mt-4 overflow-x-auto border border-line bg-raised">
            <table className="w-full min-w-[640px] text-left text-xs">
              <thead className="bg-paper text-muted uppercase">
                <tr>
                  {source.headers.slice(0, 6).map((header) => (
                    <th key={header} className="px-3 py-2 font-medium">
                      {header}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {snapshot.map((row, index) => (
                  <tr key={index} className="border-t border-line">
                    {source.headers.slice(0, 6).map((header, cell) => (
                      <td key={header} className="max-w-[180px] truncate px-3 py-2">
                        {row[cell] || "—"}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}

      {source.kind !== "google_sheet" ? (
        <section className="mt-10 border-t border-line pt-8">
          <h2 className="font-serif text-2xl">Replace the file</h2>
          <p className="mt-2 max-w-xl text-sm leading-6 text-muted">
            Upload a new CSV for this source. Applicants matched by email keep their record. Facts from this source are replaced.
          </p>
          <div className="mt-4">
            <CsvReplace sourceId={source.id} />
          </div>
        </section>
      ) : null}
    </div>
  );
}
