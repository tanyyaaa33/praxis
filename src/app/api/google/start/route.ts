import { getRequestSession, signOAuthState } from "@/lib/auth";
import { googleAuthUrl, googleConfigured } from "@/lib/google";
import { redirect } from "next/navigation";

export async function GET() {
  const session = await getRequestSession();
  if (!session) redirect("/login");
  if (!googleConfigured()) redirect("/sources/new?error=google-not-configured");
  redirect(googleAuthUrl(signOAuthState(session.uid)));
}
