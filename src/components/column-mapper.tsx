"use client";

import { useState } from "react";
import { FIELD_LABELS, FIELDS, type CanonicalField } from "@/lib/fields";
import { SelectInput } from "@/components/ui";

export function ColumnMapper({
  headers,
  preview,
  initialMapping,
}: {
  headers: string[];
  preview: string[][];
  initialMapping: Record<string, string>;
}) {
  const [mapping, setMapping] = useState<Record<string, string>>(initialMapping);

  function choose(header: string, field: string) {
    setMapping((current) => {
      const next = { ...current, [header]: field };
      if (field) {
        for (const key of Object.keys(next)) {
          if (key !== header && next[key] === field) next[key] = "";
        }
      }
      return next;
    });
  }

  return (
    <div className="space-y-4">
      <div className="overflow-x-auto border border-line">
        <table className="w-full min-w-[520px] text-left text-sm">
          <thead className="bg-paper text-xs tracking-wide text-muted uppercase">
            <tr>
              <th className="px-3 py-2 font-medium">Column in the sheet</th>
              <th className="px-3 py-2 font-medium">Field in Praxis</th>
              <th className="px-3 py-2 font-medium">First values</th>
            </tr>
          </thead>
          <tbody>
            {headers.map((header, index) => (
              <tr key={`${header}-${index}`} className="border-t border-line align-top">
                <td className="px-3 py-2">
                  {header}
                  <input type="hidden" name={`header:${index}`} value={header} />
                </td>
                <td className="px-3 py-2">
                  <SelectInput
                    name={`field:${index}`}
                    value={mapping[header] ?? ""}
                    aria-label={`Map ${header}`}
                    onChange={(event) => choose(header, event.target.value)}
                  >
                    <option value="">Ignore</option>
                    {FIELDS.map((field) => (
                      <option key={field} value={field}>
                        {FIELD_LABELS[field as CanonicalField]}
                      </option>
                    ))}
                  </SelectInput>
                </td>
                <td className="max-w-xs px-3 py-2 text-muted">
                  {preview
                    .map((row) => row[index])
                    .filter(Boolean)
                    .slice(0, 3)
                    .join(" · ") || "—"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-xs leading-5 text-muted">
        Map a name or an email. Rows with the same email update one applicant. Every imported value keeps this sheet as its source.
      </p>
    </div>
  );
}
