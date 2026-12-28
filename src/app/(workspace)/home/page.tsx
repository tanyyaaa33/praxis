import Link from "next/link";
import { EmptyState, PageIntro } from "@/components/app-shell";
import { requireUser } from "@/lib/auth";
import { countCandidates, countForPool, listPools, listSources, poolQuery, recentCandidates } from "@/lib/candidates";
import { formatWhen, sourceKindLabel } from "@/lib/format";
import { describeQuery, serializeQuery } from "@/lib/query";

export const instant = false;
export const metadata = { title: "Overview" };

export default async function OverviewPage() {
  const { workspace } = await requireUser();
  const total = countCandidates(workspace.id);
  const sources = listSources(workspace.id);
  const pools = listPools(workspace.id);
  const recent = recentCandidates(workspace.id);

  return (
    <div className="mx-auto max-w-5xl">
      <PageIntro
        kicker={workspace.name}
        title="Overview"
        lede="Applicant records with the spreadsheet they came from. Filters narrow the list. The profile is what you inspect."
        actions={
          <Link href="/sources/new" className="inline-flex h-10 items-center rounded-md bg-ink px-3.5 text-sm text-paper hover:bg-accent">
            Connect a spreadsheet
          </Link>
        }
      />

      <dl className="grid gap-3 sm:grid-cols-3">
        <Stat label="Applicants" value={String(total)} />
        <Stat label="Sources" value={String(sources.length)} />
        <Stat label="Pools" value={String(pools.length)} />
      </dl>

      {total === 0 ? (
        <div className="mt-8">
          <EmptyState
            title="This workspace has no applicants yet."
            body="Connect a Google Sheet or upload a CSV. A sample sheet is there if you want to see filters and profiles before a real import."
            action={
              <Link href="/sources/new" className="inline-flex h-10 items-center rounded-md bg-ink px-3.5 text-sm text-paper hover:bg-accent">
                Connect a spreadsheet
              </Link>
            }
          />
        </div>
      ) : null}

      <div className="mt-10 grid gap-10 lg:grid-cols-2">
        <section>
          <div className="mb-3 flex items-baseline justify-between">
            <h2 className="font-serif text-2xl">Sources</h2>
            <Link href="/sources" className="text-sm text-muted underline-offset-4 hover:underline">
              All sources
            </Link>
          </div>
          {sources.length === 0 ? (
            <p className="text-sm text-muted">No spreadsheet connected.</p>
          ) : (
            <ul className="divide-y divide-line border-y border-line">
              {sources.map((source) => (
                <li key={source.id} className="py-3">
                  <Link href={`/sources/${source.id}`} className="text-sm hover:underline">
                    {source.name}
                  </Link>
                  <p className="mt-1 text-xs text-muted">
                    {sourceKindLabel(source.kind)} · {source.rowCount} rows · {formatWhen(source.lastSyncedAt)}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </section>
        <section>
          <div className="mb-3 flex items-baseline justify-between">
            <h2 className="font-serif text-2xl">Pools</h2>
            <Link href="/pools" className="text-sm text-muted underline-offset-4 hover:underline">
              All pools
            </Link>
          </div>
          {pools.length === 0 ? (
            <p className="text-sm text-muted">Save a filtered view from Candidates when you want to return to it.</p>
          ) : (
            <ul className="divide-y divide-line border-y border-line">
              {pools.slice(0, 5).map((pool) => {
                const query = poolQuery(pool);
                return (
                  <li key={pool.id} className="py-3">
                    <Link href={poolHref(query)} className="text-sm hover:underline">
                      {pool.name}
                    </Link>
                    <p className="mt-1 text-xs text-muted">
                      {countForPool(workspace.id, pool)} applicants · {describeQuery(query)}
                    </p>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>

      {recent.length ? (
        <section className="mt-10">
          <h2 className="font-serif text-2xl">Recently updated</h2>
          <ul className="mt-3 divide-y divide-line border-y border-line">
            {recent.map((candidate) => (
              <li key={candidate.id} className="flex flex-wrap items-baseline justify-between gap-2 py-3">
                <Link href={`/candidates/${candidate.id}`} className="text-sm hover:underline">
                  {candidate.fullName}
                </Link>
                <span className="text-xs text-muted">
                  {[candidate.role, candidate.college, candidate.graduationYear].filter(Boolean).join(" · ")}
                </span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="border border-line bg-raised px-4 py-4">
      <dt className="text-xs tracking-wide text-muted uppercase">{label}</dt>
      <dd className="mt-1 font-serif text-4xl tracking-tight">{value}</dd>
    </div>
  );
}

function poolHref(query: ReturnType<typeof poolQuery>) {
  const search = serializeQuery(query, { includePool: true });
  return search ? `/candidates?${search}` : "/candidates";
}
