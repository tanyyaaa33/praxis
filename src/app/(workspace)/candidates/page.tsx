import Link from "next/link";
import { EmptyState, PageIntro } from "@/components/app-shell";
import { FilterBar } from "@/components/filter-bar";
import { requireUser } from "@/lib/auth";
import { countCandidates, listCandidates, listPools, pageSize, workspaceColleges, workspaceSkills } from "@/lib/candidates";
import { describeQuery, parseQuery, serializeQuery, type CandidateQuery } from "@/lib/query";

export const instant = false;
export const metadata = { title: "Candidates" };

export default async function CandidatesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { workspace } = await requireUser();
  const raw = await searchParams;
  const query = parseQuery(raw);
  const saved = raw.saved === "1";
  const total = countCandidates(workspace.id);
  const { rows, matched, page } = listCandidates(workspace.id, query);
  const skills = workspaceSkills(workspace.id);
  const colleges = workspaceColleges(workspace.id);
  const pools = listPools(workspace.id);
  const pool = pools.find((item) => item.id === query.pool);
  const exportSearch = serializeQuery(query);
  const pages = Math.max(1, Math.ceil(matched / pageSize()));

  return (
    <div className="mx-auto max-w-6xl">
      <PageIntro
        kicker={pool ? `Pool · ${pool.name}` : "Candidates"}
        title={pool ? pool.name : "Candidates"}
        lede={
          total === 0
            ? "Import a spreadsheet to build the first records."
            : `${matched} of ${total} applicants match this view. ${describeQuery(query)}. Sorted by graduation year.`
        }
        actions={
          total > 0 ? (
            <a
              href={exportSearch ? `/api/export?${exportSearch}` : "/api/export"}
              className="inline-flex h-10 items-center rounded-md border border-line-strong bg-raised px-3.5 text-sm"
            >
              Export CSV
            </a>
          ) : null
        }
      />
      {saved ? <p className="mb-6 text-sm text-accent">Pool saved. It is listed under Pools.</p> : null}

      {total === 0 ? (
        <EmptyState
          title="No applicants in this workspace."
          body="Connect the spreadsheet your team already uses, or load the sample sheet to see how a sourced profile reads."
          action={
            <Link href="/sources/new" className="text-sm underline-offset-4 hover:underline">
              Connect a spreadsheet
            </Link>
          }
        />
      ) : (
        <div className="grid items-start gap-8 lg:grid-cols-[260px_minmax(0,1fr)]">
          <FilterBar query={{ ...query, page }} skills={skills} colleges={colleges} />
          <div>
            {matched === 0 ? (
              <EmptyState title="No applicants match this view." body="Clear a filter, or widen the graduation years and skills." />
            ) : (
              <div className="overflow-x-auto border border-line bg-raised">
                <table className="w-full min-w-[760px] text-left text-sm">
                  <thead className="bg-paper text-xs tracking-wide text-muted uppercase">
                    <tr>
                      <th className="px-3 py-2 font-medium">Name</th>
                      <th className="px-3 py-2 font-medium">Role</th>
                      <th className="px-3 py-2 font-medium">College</th>
                      <th className="px-3 py-2 font-medium">Year</th>
                      <th className="px-3 py-2 font-medium">Skills</th>
                      <th className="px-3 py-2 font-medium">Links on file</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((candidate) => {
                      const back = serializeQuery({ ...query, page }, { includePage: true, includePool: true });
                      return (
                        <tr key={candidate.id} className="border-t border-line align-top">
                          <td className="px-3 py-3">
                            <Link href={`/candidates/${candidate.id}${back ? `?${back}` : ""}`} className="font-medium hover:underline">
                              {candidate.fullName}
                            </Link>
                            <p className="mt-0.5 text-xs text-muted">{candidate.location}</p>
                          </td>
                          <td className="px-3 py-3 text-muted">{candidate.role ?? "—"}</td>
                          <td className="px-3 py-3">{candidate.college ?? "—"}</td>
                          <td className="px-3 py-3 tabular-nums">{candidate.graduationYear ?? "—"}</td>
                          <td className="max-w-xs px-3 py-3 text-muted">{candidate.skillsText ?? "—"}</td>
                          <td className="px-3 py-3 text-xs text-imported">
                            <LinkList candidate={candidate} />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
            {pages > 1 ? (
              <nav className="mt-4 flex items-center justify-between text-sm" aria-label="Pages">
                <PageLink query={{ ...query, page }} target={page - 1} disabled={page <= 1}>
                  Previous
                </PageLink>
                <span className="text-muted">
                  Page {page} of {pages}
                </span>
                <PageLink query={{ ...query, page }} target={page + 1} disabled={page >= pages}>
                  Next
                </PageLink>
              </nav>
            ) : null}
            <p className="mt-4 text-xs leading-5 text-muted">
              Filters use the latest imported value for each field. Open a profile to see every source.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}

function LinkList({
  candidate,
}: {
  candidate: { github: string | null; portfolio: string | null; codeforces: string | null };
}) {
  const items = [
    candidate.github ? "GitHub" : null,
    candidate.codeforces ? "Codeforces" : null,
    candidate.portfolio ? "Portfolio" : null,
  ].filter(Boolean);
  if (!items.length) return <span className="text-faint">None</span>;
  return <span>{items.join(" · ")}</span>;
}

function PageLink({
  query,
  target,
  disabled,
  children,
}: {
  query: CandidateQuery;
  target: number;
  disabled: boolean;
  children: React.ReactNode;
}) {
  if (disabled) return <span className="text-faint">{children}</span>;
  const search = serializeQuery({ ...query, page: target }, { includePage: true, includePool: true });
  return (
    <Link href={search ? `/candidates?${search}` : "/candidates"} className="underline-offset-4 hover:underline">
      {children}
    </Link>
  );
}
