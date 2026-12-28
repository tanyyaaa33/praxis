/** Parse RFC-style CSV, including quoted commas and newlines. */
export function parseCsv(text: string): string[][] {
  const input = text.replace(/^\uFEFF/, "").replace(/\r\n/g, "\n").replace(/\r/g, "\n");
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let inQuotes = false;

  for (let i = 0; i < input.length; i += 1) {
    const char = input[i];
    if (inQuotes) {
      if (char === '"') {
        if (input[i + 1] === '"') {
          cell += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        cell += char;
      }
      continue;
    }
    if (char === '"') {
      inQuotes = true;
      continue;
    }
    if (char === ",") {
      row.push(cell);
      cell = "";
      continue;
    }
    if (char === "\n") {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
      continue;
    }
    cell += char;
  }

  if (cell.length > 0 || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }

  return rows.filter((entry) => entry.some((value) => value.trim() !== ""));
}

export function toCsv(rows: string[][]): string {
  const body = rows
    .map((row) => row.map(csvCell).join(","))
    .join("\r\n");
  return `\uFEFF${body}\r\n`;
}

function csvCell(value: string): string {
  if (/[",\r\n]/.test(value)) return `"${value.replace(/"/g, '""')}"`;
  return value;
}

export function tableFromGrid(grid: string[][]): { headers: string[]; rows: string[][] } {
  const matrix = grid.filter((row) => row.some((cell) => cell.trim() !== ""));
  if (matrix.length === 0) {
    throw new Error("The sheet is empty.");
  }
  if (matrix[0].every((cell) => cell.trim() === "")) {
    throw new Error("The first row needs column names.");
  }
  const headers = uniqueHeaders(matrix[0].map((cell) => cell.trim())).slice(0, 60);
  const rows = matrix.slice(1).map((row) => headers.map((_, index) => (row[index] ?? "").trim().slice(0, 5000)));
  return { headers, rows };
}

export function uniqueHeaders(headers: string[]): string[] {
  const seen = new Map<string, number>();
  return headers.map((header) => {
    const base = header.trim() || "Column";
    const count = seen.get(base) ?? 0;
    seen.set(base, count + 1);
    return count === 0 ? base : `${base} (${count + 1})`;
  });
}
