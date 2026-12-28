import Link from "next/link";
import { notFound } from "next/navigation";
import { OriginLegend, OriginNote } from "@/components/origin-note";
import { requireUser } from "@/lib/auth";
import { candidateFacts, candidateSourceNames, getCandidate } from "@/lib/candidates";
import { externalLink, FIELD_GROUPS, FIELD_LABELS, splitSkills, type CanonicalField } from "@/lib/fields";
import { parseQuery, serializeQuery } from "@/lib/query";

export const instant = false;

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { workspace } = await requireUser();
  const candidate = getCandidate(workspace.id, id);
  return { title: candidate?.fullName ?? "Applicant" };
}

export default async function CandidatePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { workspace } = await requireUser();
  const { id } = await params;
  const candidate = getCandidate(workspace.id, id);
  if (!candidate) notFound();
  const facts = candidateFacts(candidate.id);
  const sources = candidateSourceNames(candidate.id);
  const query = parseQuery(await searchParams);
  const back = serializeQuery(query, { includePage: true, includePool: true });
  const grouped = FIELD_GROUPS.map((group) => ({
    ...group,
    entries: group.fields
      .map((field) => ({ field, facts: facts.filter((fact) => fact.field === field) }))
      .filter((entry) => entry.facts.length > 0),
  })).filter((group) => group.entries.length > 0);

  return (
    <div className="mx-auto max-w-5xl">
      <Link href={back ? `/candidates?${back}` : "/candidates"} className="text-sm text-muted underline-offset-4 hover:underline">
        Back to candidates
      </Link>
      <div className="mt-6 grid gap-10 lg:grid-cols-[280px_minmax(0,1fr)]">
        <aside>
          <p className="text-xs tracking-[0.16em] text-muted uppercase">Applicant</p>
          <h1 className="mt-2 font-serif text-4xl tracking-tight">{candidate.fullName}</h1>
          <p className="mt-2 text-sm text-muted">{[candidate.role, candidate.location].filter(Boolean).join(" · ") || "Role not imported"}</p>
          <dl className="mt-6 space-y-3 text-sm">
            <Meta label="Email" value={candidate.email} />
            <Meta label="College" value={candidate.college} />
            <Meta label="Graduation" value={candidate.graduationYear ? String(candidate.graduationYear) : null} />
          </dl>
          <div className="mt-6">
            <p className="text-xs tracking-wide text-muted uppercase">Sources</p>
            <ul className="mt-2 space-y-1 text-sm">
              {sources.map((source) => (
                <li key={source}>{source}</li>
              ))}
            </ul>
          </div>
          <div className="mt-8">
            <OriginLegend />
            <p className="mt-3 text-xs leading-5 text-muted">This record only has imported facts.</p>
          </div>
        </aside>
        <div className="space-y-10">
          {grouped.map((group) => (
            <section key={group.title}>
              <h2 className="font-serif text-2xl">{group.title}</h2>
              <dl className="mt-4 divide-y divide-line border-y border-line">
                {group.entries.map((entry) => (
                  <div key={entry.field} className="grid gap-2 py-4 sm:grid-cols-[160px_minmax(0,1fr)]">
                    <dt className="text-sm text-muted">{FIELD_LABELS[entry.field]}</dt>
                    <dd className="space-y-4">
                      {entry.facts.map((fact) => (
                        <div key={fact.id}>
                          <FactValue field={entry.field} value={fact.value} />
                          <OriginNote origin={fact.origin} sourceName={fact.sourceName} columnName={fact.columnName} />
                        </div>
                      ))}
                    </dd>
                  </div>
                ))}
              </dl>
            </section>
          ))}
          <p className="border-t border-line pt-6 text-sm leading-6 text-muted">
            There is no overall score on this record. GitHub activity, competitive-programming results, and practical assessments are not connected in this version.
          </p>
        </div>
      </div>
    </div>
  );
}

function Meta({ label, value }: { label: string; value: string | null }) {
  if (!value) return null;
  return (
    <div>
      <dt className="text-xs tracking-wide text-muted uppercase">{label}</dt>
      <dd className="mt-0.5">{value}</dd>
    </div>
  );
}

function FactValue({ field, value }: { field: CanonicalField; value: string }) {
  if (field === "skills") {
    const skills = splitSkills(value);
    if (skills.length > 1 || (skills.length === 1 && skills[0] !== value.trim())) {
      return (
        <ul className="flex flex-wrap gap-1.5">
          {skills.map((skill) => (
            <li key={skill} className="border border-line bg-paper px-2 py-0.5 text-sm">
              {skill}
            </li>
          ))}
        </ul>
      );
    }
  }
  const href = externalLink(field, value);
  if (href) {
    return (
      <a href={href} target="_blank" rel="noreferrer" className="text-sm break-all underline underline-offset-4">
        {value}
      </a>
    );
  }
  return <p className="text-sm leading-6 whitespace-pre-wrap">{value}</p>;
}
