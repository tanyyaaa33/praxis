import assert from "node:assert/strict";
import test from "node:test";
import { parseCsv, tableFromGrid, toCsv } from "./csv.ts";
import { matchHeader, parseYear, splitSkills, suggestMapping } from "./fields.ts";
import { describeQuery, parseQuery } from "./query.ts";

test("parseCsv handles quotes and newlines", () => {
  const rows = parseCsv('Name,Notes\n"Iyer, Ananya","Line one\nLine two"\n');
  assert.deepEqual(rows, [
    ["Name", "Notes"],
    ["Iyer, Ananya", "Line one\nLine two"],
  ]);
});

test("tableFromGrid uses the header and pads short rows", () => {
  const table = tableFromGrid([
    ["Name", "Email"],
    ["Ada"],
  ]);
  assert.deepEqual(table.headers, ["Name", "Email"]);
  assert.deepEqual(table.rows, [["Ada", ""]]);
});

test("toCsv round-trips a comma", () => {
  const csv = toCsv([
    ["Name", "Notes"],
    ["Ada", "a, b"],
  ]);
  const parsed = parseCsv(csv);
  assert.equal(parsed[1][1], "a, b");
});

test("headers map onto applicant fields", () => {
  assert.equal(matchHeader("Graduation year"), "graduation_year");
  assert.equal(matchHeader("GitHub URL"), "github");
  const mapping = suggestMapping(["Name", "Email", "College"]);
  assert.equal(mapping.Name, "full_name");
  assert.equal(mapping.Email, "email");
  assert.equal(mapping.College, "college");
});

test("skills and years parse without inventing data", () => {
  assert.deepEqual(splitSkills("Java, C++ and PostgreSQL"), ["Java", "C++", "PostgreSQL"]);
  assert.equal(parseYear("Batch of 2024"), 2024);
  assert.equal(parseYear("three years"), null);
});

test("describeQuery names the active filters", () => {
  const query = parseQuery({ role: "Backend", skills: "Java,Python", github: "1", yearFrom: "2024" });
  assert.match(describeQuery(query), /Backend/);
  assert.match(describeQuery(query), /Java or Python/);
  assert.match(describeQuery(query), /GitHub/);
});
