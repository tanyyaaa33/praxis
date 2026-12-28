import Link from "next/link";
import { Wordmark } from "@/components/wordmark";

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-full max-w-lg flex-col justify-center px-6 py-16">
      <Wordmark />
      <h1 className="mt-8 font-serif text-4xl">That page is not in the record.</h1>
      <p className="mt-3 text-sm leading-6 text-muted">The link may be old, or the applicant was removed with their source.</p>
      <Link href="/candidates" className="mt-6 text-sm underline-offset-4 hover:underline">
        Back to candidates
      </Link>
    </main>
  );
}
