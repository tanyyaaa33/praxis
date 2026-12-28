import Link from "next/link";
import { PageIntro } from "@/components/app-shell";
import { requireUser } from "@/lib/auth";
import { listSources } from "@/lib/candidates";
import { formatWhen, sourceKindLabel } from "@/lib/format";

export const instant = false;
export const metadata = { title: "Sources" };

export default async function SourcesPage() {
  const { workspace } = await requireUser();
  const sources = listSources(workspace.id);

  return (
    <div className="mx-auto max-w-4xl">
      <PageIntro
        title="Sources"
        lede="Each spreadsheet is a source. Re-sync replaces the facts that came from it and leaves other sources in place."
        actions={
          <Link href="/sources/new" className="inline-flex h-10 items-center rounded-md bg-ink px-3.5 text-sm text-paper hover:bg-accent">
            Connect a spreadsheet
          </Link>
        }
      />
      {sources.length === 0 ? (
        <p className="text-sm text-muted">No sources yet.</p>
      ) : (
        <ul className="divide-y divide-line border-y border-line">
          {sources.map((source) => (
            <li key={source.id} className="flex flex-wrap items-baseline justify-between gap-3 py-4">
              <div>
                <Link href={`/sources/${source.id}`} className="text-sm font-medium hover:underline">
                  {source.name}
                </Link>
                <p className="mt-1 text-xs text-muted">
                  {sourceKindLabel(source.kind)} · {source.rowCount} rows · {formatWhen(source.lastSyncedAt)}
                </p>
                {source.lastError ? <p className="mt-1 text-xs text-danger">{source.lastError}</p> : null}
              </div>
              <Link href={`/sources/${source.id}`} className="text-sm text-muted underline-offset-4 hover:underline">
                Open
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
