import { originLabel } from "@/lib/format";

const tone: Record<string, string> = {
  imported: "text-imported",
  claimed: "text-claimed",
  demonstrated: "text-demonstrated",
};

export function OriginNote({
  origin,
  sourceName,
  columnName,
}: {
  origin: string;
  sourceName: string;
  columnName: string | null;
}) {
  return (
    <p className={`mt-1 font-mono text-[11px] tracking-wide ${tone[origin] ?? "text-imported"}`}>
      {originLabel(origin)}
      <span className="text-faint">
        {" "}
        · {sourceName}
        {columnName ? ` · ${columnName}` : ""}
      </span>
    </p>
  );
}

export function OriginLegend() {
  return (
    <ul className="space-y-2 text-sm leading-6 text-muted">
      <li>
        <span className="text-imported">Imported</span> — brought in from a spreadsheet you connected.
      </li>
      <li>
        <span className="text-claimed">Claimed</span> — stated by the candidate, once that distinction is recorded.
      </li>
      <li>
        <span className="text-demonstrated">Demonstrated</span> — observed in work Praxis can point to.
      </li>
    </ul>
  );
}
