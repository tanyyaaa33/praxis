# Praxis

Know what your engineering candidates can actually do.

Praxis is an intelligence layer for technical hiring. This version is the first usable workspace: a recruiter signs in, imports an applicant spreadsheet, and inspects sourced profiles. There is no overall candidate score.

## What this version does

- Recruiter account and a workspace
- Google Sheets and CSV import, with re-sync
- Candidate profiles where every value names its source
- Search, filters, and saved pools
- CSV export of the current view

Rows with the same email update one applicant. A second spreadsheet can add facts without erasing the first. Filters use the latest value. The profile lists every source.

## What this version does not do

GitHub activity, Codeforces results, practical assessments, side-by-side comparisons, team notes, and other ATS connections are later work. They are not stubbed as scores.

## Run it

```bash
npm install
npm run dev
```

Open http://localhost:3000 and create a workspace. Leave “Start with a sample applicant sheet” checked to browse eighteen fictional applicants.

To try a second source on the same people, import `samples/campus-drive-update.csv`. Ananya Iyer’s profile will show both graduation years, each with its sheet.

The database is `data/praxis.db`. Delete that folder to start over.

## Google Sheets

CSV import works without Google. To connect a live sheet:

1. In Google Cloud, create an OAuth client (Web application) and enable the Google Sheets API.
2. Set the authorized redirect URI to `http://localhost:3000/api/google/callback`.
3. Copy `.env.example` to `.env.local` and fill in `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, and `APP_URL`.
4. Restart the dev server, then connect Google from Sources.

Praxis requests read-only spreadsheet access.

## Checks

```bash
npm test
npm run lint
```
