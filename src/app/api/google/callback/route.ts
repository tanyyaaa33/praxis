import { getRequestSession, readOAuthState } from "@/lib/auth";
import { exchangeGoogleCode, saveGoogleAccount } from "@/lib/google";
import { redirect } from "next/navigation";

export async function GET(request: Request) {
  const url = new URL(request.url);
  if (url.searchParams.get("error")) redirect("/sources/new?error=google-denied");
  const session = await getRequestSession();
  if (!session) redirect("/login");
  const stateUser = readOAuthState(url.searchParams.get("state"));
  if (!stateUser || stateUser !== session.uid) redirect("/sources/new?error=google-state");
  const code = url.searchParams.get("code");
  if (!code) redirect("/sources/new?error=google-exchange");
  try {
    const tokens = await exchangeGoogleCode(code);
    saveGoogleAccount({
      userId: session.uid,
      email: tokens.email,
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken,
      expiresAt: tokens.expiresAt,
    });
  } catch {
    redirect("/sources/new?error=google-exchange");
  }
  redirect("/sources/new?connected=1");
}
