import { ImportWizard } from "@/components/import-wizard";
import { PageIntro } from "@/components/app-shell";
import { requireUser } from "@/lib/auth";
import { listSources } from "@/lib/candidates";
import { getGoogleAccount, googleConfigured } from "@/lib/google";

export const instant = false;
export const metadata = { title: "Connect a spreadsheet" };

const errors: Record<string, string> = {
  "google-not-configured": "Google Sheets is not configured in this environment. Upload a CSV instead.",
  "google-denied": "Google access was declined.",
  "google-state": "That Google connection expired before it finished. Try again.",
  "google-exchange": "Google did not complete the connection.",
};

export default async function NewSourcePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { user, workspace } = await requireUser();
  const params = await searchParams;
  const errorKey = typeof params.error === "string" ? params.error : "";
  const connected = params.connected === "1";
  const account = getGoogleAccount(user.id);
  const notice = errors[errorKey] ?? (connected ? `Google is connected${account?.email ? ` as ${account.email}` : ""}. Paste a spreadsheet link below.` : null);

  return (
    <div className="mx-auto max-w-4xl">
      <PageIntro
        title="Connect a spreadsheet"
        lede="Import applicants from the sheet your team already keeps. Praxis does not collect a second application."
      />
      <ImportWizard
        googleConfigured={googleConfigured()}
        googleEmail={account?.email ?? null}
        notice={notice}
        hasSample={listSources(workspace.id).some((source) => source.kind === "sample")}
      />
    </div>
  );
}
