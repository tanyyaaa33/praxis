"use client";

import { useActionState, useRef } from "react";
import { useRouter } from "next/navigation";
import { savePool } from "@/server/pool-actions";
import type { CandidateQuery } from "@/lib/query";
import { serializeQuery } from "@/lib/query";
import { Button, TextInput } from "@/components/ui";
import { cx } from "@/lib/format";

export function FilterBar({
  query,
  skills,
  colleges,
}: {
  query: CandidateQuery;
  skills: string[];
  colleges: string[];
}) {
  const router = useRouter();
  const formRef = useRef<HTMLFormElement>(null);
  const [poolState, saveAction, saving] = useActionState(savePool, { error: null });

  function push(patch: Partial<CandidateQuery> = {}) {
    const form = formRef.current;
    if (!form) return;
    const data = new FormData(form);
    const selected = String(data.get("skills") ?? "")
      .split(",")
      .map((skill) => skill.trim())
      .filter(Boolean);
    const next: CandidateQuery = {
      q: String(data.get("q") ?? "").trim(),
      yearFrom: String(data.get("yearFrom") ?? "").trim(),
      yearTo: String(data.get("yearTo") ?? "").trim(),
      college: String(data.get("college") ?? "").trim(),
      location: String(data.get("location") ?? "").trim(),
      role: String(data.get("role") ?? "").trim(),
      skills: patch.skills ?? selected,
      skillMode: patch.skillMode ?? (String(data.get("skillMode") ?? "") === "all" ? "all" : "any"),
      github: patch.github ?? data.get("github") === "on",
      codeforces: patch.codeforces ?? data.get("codeforces") === "on",
      portfolio: patch.portfolio ?? data.get("portfolio") === "on",
      page: 1,
      pool: "",
    };
    const search = serializeQuery(next);
    router.push(search ? `/candidates?${search}` : "/candidates");
  }

  function toggleSkill(skill: string) {
    const next = query.skills.includes(skill) ? query.skills.filter((item) => item !== skill) : [...query.skills, skill];
    push({ skills: next });
  }

  return (
    <div>
      <form
        ref={formRef}
        key={serializeQuery({ ...query, page: 1, pool: "" })}
        className="space-y-4"
        onSubmit={(event) => {
          event.preventDefault();
          push();
        }}
      >
        <input type="hidden" name="skills" value={query.skills.join(",")} />
        <label className="block text-sm">
          <span className="mb-1.5 block">Search</span>
          <TextInput name="q" defaultValue={query.q} placeholder="Name, college, project, skill" />
        </label>
        <div className="grid grid-cols-2 gap-2">
          <label className="block text-sm">
            <span className="mb-1.5 block">Year from</span>
            <TextInput name="yearFrom" inputMode="numeric" defaultValue={query.yearFrom} placeholder="2024" />
          </label>
          <label className="block text-sm">
            <span className="mb-1.5 block">Year to</span>
            <TextInput name="yearTo" inputMode="numeric" defaultValue={query.yearTo} placeholder="2026" />
          </label>
        </div>
        <label className="block text-sm">
          <span className="mb-1.5 block">College</span>
          <TextInput name="college" defaultValue={query.college} list="college-options" placeholder="Contains…" />
          <datalist id="college-options">
            {colleges.map((college) => (
              <option key={college} value={college} />
            ))}
          </datalist>
        </label>
        <label className="block text-sm">
          <span className="mb-1.5 block">Location</span>
          <TextInput name="location" defaultValue={query.location} placeholder="Contains…" />
        </label>
        <label className="block text-sm">
          <span className="mb-1.5 block">Role</span>
          <TextInput name="role" defaultValue={query.role} placeholder="Backend" />
        </label>
        <div>
          <div className="mb-1.5 flex items-center justify-between gap-2 text-sm">
            <span>Skills</span>
            <select
              name="skillMode"
              defaultValue={query.skillMode}
              aria-label="Skill match"
              className="bg-transparent text-xs text-muted"
              onChange={(event) => push({ skillMode: event.target.value === "all" ? "all" : "any" })}
            >
              <option value="any">Any selected</option>
              <option value="all">Every selected</option>
            </select>
          </div>
          {skills.length ? (
            <div className="flex max-h-44 flex-wrap gap-1.5 overflow-auto">
              {skills.map((skill) => {
                const on = query.skills.includes(skill);
                return (
                  <button
                    key={skill}
                    type="button"
                    aria-pressed={on}
                    onClick={() => toggleSkill(skill)}
                    className={cx(
                      "cursor-pointer rounded-full border px-2.5 py-1 text-xs",
                      on ? "border-ink bg-ink text-paper" : "border-line bg-raised text-ink hover:border-ink",
                    )}
                  >
                    {skill}
                  </button>
                );
              })}
            </div>
          ) : (
            <p className="text-xs text-muted">Skills appear here after an import.</p>
          )}
        </div>
        <fieldset className="space-y-2">
          <legend className="mb-1 text-sm">Link on file</legend>
          <Check name="github" label="GitHub" defaultChecked={query.github} onChange={() => push()} />
          <Check name="codeforces" label="Codeforces" defaultChecked={query.codeforces} onChange={() => push()} />
          <Check name="portfolio" label="Portfolio" defaultChecked={query.portfolio} onChange={() => push()} />
        </fieldset>
        <div className="flex items-center gap-3">
          <Button type="submit">Apply filters</Button>
          <button
            type="button"
            className="cursor-pointer text-sm text-muted underline-offset-4 hover:underline"
            onClick={() => router.push("/candidates")}
          >
            Clear
          </button>
        </div>
      </form>

      <form action={saveAction} className="mt-8 border-t border-line pt-5">
        <p className="text-sm">Save this view as a pool</p>
        <div className="mt-2 flex gap-2">
          <TextInput name="name" placeholder="Backend, 2024" maxLength={80} aria-label="Pool name" />
          <Button type="submit" variant="line" disabled={saving}>
            Save
          </Button>
        </div>
        <HiddenQuery query={query} />
        {poolState.error ? (
          <p role="alert" className="mt-2 text-sm text-danger">
            {poolState.error}
          </p>
        ) : null}
      </form>
    </div>
  );
}

function HiddenQuery({ query }: { query: CandidateQuery }) {
  return (
    <>
      <input type="hidden" name="q" value={query.q} />
      <input type="hidden" name="yearFrom" value={query.yearFrom} />
      <input type="hidden" name="yearTo" value={query.yearTo} />
      <input type="hidden" name="college" value={query.college} />
      <input type="hidden" name="location" value={query.location} />
      <input type="hidden" name="role" value={query.role} />
      <input type="hidden" name="skills" value={query.skills.join(",")} />
      <input type="hidden" name="skillMode" value={query.skillMode} />
      <input type="hidden" name="github" value={query.github ? "1" : ""} />
      <input type="hidden" name="codeforces" value={query.codeforces ? "1" : ""} />
      <input type="hidden" name="portfolio" value={query.portfolio ? "1" : ""} />
    </>
  );
}

function Check({
  name,
  label,
  defaultChecked,
  onChange,
}: {
  name: string;
  label: string;
  defaultChecked: boolean;
  onChange: () => void;
}) {
  return (
    <label className="flex items-center gap-2 text-sm">
      <input
        type="checkbox"
        name={name}
        defaultChecked={defaultChecked}
        onChange={() => {
          // Let the checkbox commit before the form is read.
          queueMicrotask(onChange);
        }}
      />
      {label}
    </label>
  );
}
