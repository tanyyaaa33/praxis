import { Suspense } from "react";
import { redirect } from "next/navigation";
import { AuthForm } from "@/components/auth-form";
import { Wordmark } from "@/components/wordmark";
import { getSession } from "@/lib/auth";

export const instant = false;
export const metadata = { title: "Sign in" };

export default function LoginPage() {
  return (
    <Suspense fallback={<AuthScreen mode="login" />}>
      <LoginGate />
    </Suspense>
  );
}

async function LoginGate() {
  if (await getSession()) redirect("/home");
  return <AuthScreen mode="login" />;
}

function AuthScreen({ mode }: { mode: "login" | "signup" }) {
  return (
    <main className="mx-auto flex min-h-full max-w-md flex-col justify-center px-6 py-16">
      <Wordmark />
      <h1 className="mt-8 font-serif text-4xl tracking-tight">{mode === "login" ? "Sign in" : "Open a workspace"}</h1>
      <p className="mt-2 text-sm leading-6 text-muted">
        {mode === "login"
          ? "Open the workspace where your applicant records live."
          : "A place for one hiring team to import applicants, keep the source of each fact, and decide from the record."}
      </p>
      <div className="mt-8">
        <AuthForm mode={mode} />
      </div>
    </main>
  );
}
