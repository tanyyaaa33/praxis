import Link from "next/link";
import { Wordmark } from "@/components/wordmark";
import { OriginNote } from "@/components/origin-note";

export default function HomePage() {
  return (
    <div className="min-h-full">
      <header className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-6 py-5">
        <Wordmark />
        <nav className="flex items-center gap-5 text-sm">
          <a href="https://miikaa.io" className="hidden text-muted hover:text-ink sm:inline">
            miikaa.io
          </a>
          <Link href="/login" className="text-ink">
            Sign in
          </Link>
          <Link href="/signup" className="inline-flex h-10 items-center rounded-md bg-ink px-3.5 text-paper hover:bg-accent">
            Open a workspace
          </Link>
        </nav>
      </header>

      <main>
        <section className="mx-auto grid max-w-6xl items-end gap-12 px-6 pt-10 pb-16 lg:grid-cols-[1.05fr_0.95fr] lg:pt-16">
          <div>
            <p className="text-xs tracking-[0.18em] text-muted uppercase">An intelligence layer for technical hiring</p>
            <h1 className="mt-4 max-w-xl font-serif text-5xl leading-[1.02] tracking-tight sm:text-6xl">
              Know what your engineering candidates can actually do.
            </h1>
            <p className="mt-6 max-w-xl text-lg leading-8 text-muted">
              Praxis organises the applicants you already have. Every fact keeps its source. Recruiters inspect the record and make the decision.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/signup" className="inline-flex h-11 items-center rounded-md bg-ink px-4 text-sm text-paper hover:bg-accent">
                Open a workspace
              </Link>
              <a href="#record" className="inline-flex h-11 items-center rounded-md border border-line-strong bg-raised px-4 text-sm">
                Look at a record
              </a>
            </div>
          </div>
          <ExampleRecord />
        </section>

        <section className="border-t border-line">
          <div className="mx-auto grid max-w-6xl gap-10 px-6 py-14 md:grid-cols-3">
            <Step n="01" title="Connect the sheet you already use" body="Google Sheets or a CSV export. No new job board, and no second application form." />
            <Step n="02" title="Keep a source on every fact" body="College, year, skills, projects, and links stay attached to the column they came from." />
            <Step n="03" title="Filter, then open the record" body="Search hundreds of applicants. Save a pool. Export the view. The profile shows the evidence." />
          </div>
        </section>

        <section id="record" className="border-t border-line">
          <div className="mx-auto grid max-w-6xl gap-10 px-6 py-14 lg:grid-cols-[0.8fr_1.2fr]">
            <div>
              <p className="text-xs tracking-[0.16em] text-muted uppercase">This version</p>
              <h2 className="mt-3 font-serif text-4xl tracking-tight">A workspace for sourced applicant records.</h2>
              <ul className="mt-6 space-y-3 text-sm leading-6">
                <li>Recruiter account and a workspace</li>
                <li>Google Sheets and CSV, with sync</li>
                <li>Profiles that name the source of each value</li>
                <li>Search, filters, and saved pools</li>
                <li>CSV export of the current view</li>
              </ul>
            </div>
            <div>
              <p className="text-xs tracking-[0.16em] text-muted uppercase">Later</p>
              <h2 className="mt-3 font-serif text-4xl tracking-tight">Decisions from evidence, without an overall score.</h2>
              <p className="mt-4 max-w-xl text-sm leading-6 text-muted">
                Practical tasks — debugging a service, implementing an API change, reading a pull request — will add demonstrated evidence beside the imported record. A comparison stays inspectable.
              </p>
              <div className="mt-6 overflow-x-auto border border-line bg-raised">
                <table className="w-full min-w-[520px] text-left text-sm">
                  <thead className="text-xs tracking-wide text-muted uppercase">
                    <tr>
                      <th className="px-4 py-3 font-medium">Competency</th>
                      <th className="px-4 py-3 font-medium">Candidate A</th>
                      <th className="px-4 py-3 font-medium">Candidate B</th>
                    </tr>
                  </thead>
                  <tbody>
                    <Compare row="Debugging" a="Demonstrated" b="Strong" />
                    <Compare row="API design" a="Partial" b="Demonstrated" />
                    <Compare row="Testing" a="Gap recorded" b="Demonstrated" />
                    <Compare row="Code review" a="No evidence" b="Strong" />
                  </tbody>
                </table>
              </div>
              <p className="mt-3 text-xs text-muted">Illustration of a later comparison. This version does not score candidates.</p>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-line">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-6 py-6 text-sm text-muted">
          <p>Praxis · technical hiring evidence</p>
          <a href="https://miikaa.io" className="hover:text-ink">
            miikaa.io
          </a>
        </div>
      </footer>
    </div>
  );
}

function Step({ n, title, body }: { n: string; title: string; body: string }) {
  return (
    <div>
      <p className="font-serif text-2xl text-faint">{n}</p>
      <h2 className="mt-3 font-serif text-2xl tracking-tight">{title}</h2>
      <p className="mt-2 text-sm leading-6 text-muted">{body}</p>
    </div>
  );
}

function Compare({ row, a, b }: { row: string; a: string; b: string }) {
  return (
    <tr className="border-t border-line">
      <th className="px-4 py-3 font-medium" scope="row">
        {row}
      </th>
      <td className="px-4 py-3">{a}</td>
      <td className="px-4 py-3">{b}</td>
    </tr>
  );
}

function ExampleRecord() {
  return (
    <article className="border border-line bg-raised p-5 sm:p-6">
      <p className="text-xs tracking-[0.16em] text-muted uppercase">Example record</p>
      <h2 className="mt-3 font-serif text-3xl tracking-tight">Ananya Iyer</h2>
      <p className="mt-1 text-sm text-muted">Backend engineer · Chennai</p>
      <dl className="mt-6 space-y-5">
        <ExampleFact label="College" value="IIT Madras" column="College" />
        <ExampleFact label="Graduation" value="2024" column="Graduation year" />
        <div>
          <dt className="text-xs tracking-wide text-muted uppercase">Skills</dt>
          <dd className="mt-1 flex flex-wrap gap-1.5">
            {["Java", "Spring", "PostgreSQL", "Python"].map((skill) => (
              <span key={skill} className="border border-line bg-paper px-2 py-0.5 text-sm">
                {skill}
              </span>
            ))}
          </dd>
          <OriginNote origin="imported" sourceName="Sample applicant sheet" columnName="Skills" />
        </div>
        <ExampleFact label="GitHub" value="github.com/praxis-sample/ananya" column="GitHub" />
      </dl>
    </article>
  );
}

function ExampleFact({ label, value, column }: { label: string; value: string; column: string }) {
  return (
    <div>
      <dt className="text-xs tracking-wide text-muted uppercase">{label}</dt>
      <dd className="mt-1 text-sm">{value}</dd>
      <OriginNote origin="imported" sourceName="Sample applicant sheet" columnName={column} />
    </div>
  );
}
