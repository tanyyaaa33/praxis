import { Suspense } from "react";
import { redirect } from "next/navigation";
import { AuthForm } from "@/components/auth-form";
import { Wordmark } from "@/components/wordmark";
import { getSession } from "@/lib/auth";

export const instant = false;
export const metadata = { title: "Open a workspace" };

export default function SignupPage() {
  return (
    <Suspense
      fallback={
        <main className="px-6 py-16 text-sm text-muted">
          <Wordmark />
        </main>
      }
    >
      <SignupGate />
    </Suspense>
  );
}

async function SignupGate() {
  if (await getSession()) redirect("/home");
  return (
    <main className="mx-auto flex min-h-full max-w-md flex-col justify-center px-6 py-16">
      <Wordmark />
      <h1 className="mt-8 font-serif text-4xl tracking-tight">Open a workspace</h1>
      <p className="mt-2 text-sm leading-6 text-muted">
        A place for one hiring team to import applicants, keep the source of each fact, and decide from the record.
      </p>
      <div className="mt-8">
        <AuthForm mode="signup" />
      </div>
    </main>
  );
}
