"use client";

import { useActionState } from "react";
import Link from "next/link";
import { login, signup, type AuthState } from "@/server/auth-actions";
import { Button, Field, TextInput } from "@/components/ui";

const initial: AuthState = { error: null };

export function AuthForm({ mode }: { mode: "login" | "signup" }) {
  const action = mode === "login" ? login : signup;
  const [state, formAction, pending] = useActionState(action, initial);

  return (
    <form action={formAction} className="space-y-4">
      {mode === "signup" ? (
        <Field label="Your name">
          <TextInput name="name" autoComplete="name" required maxLength={80} />
        </Field>
      ) : null}
      <Field label="Email">
        <TextInput name="email" type="email" autoComplete="email" required />
      </Field>
      <Field label="Password" hint={mode === "signup" ? "At least 8 characters." : undefined}>
        <TextInput
          name="password"
          type="password"
          autoComplete={mode === "login" ? "current-password" : "new-password"}
          required
          minLength={mode === "signup" ? 8 : undefined}
        />
      </Field>
      {mode === "signup" ? (
        <>
          <Field label="Workspace name" hint="The hiring team or requisition this record belongs to.">
            <TextInput name="workspace" placeholder="Spring hiring" maxLength={80} />
          </Field>
          <label className="flex items-start gap-2 text-sm leading-6 text-muted">
            <input name="sample" type="checkbox" defaultChecked className="mt-1" />
            <span>Start with a sample applicant sheet. You can remove it later.</span>
          </label>
        </>
      ) : null}
      {state.error ? (
        <p role="alert" className="text-sm text-danger">
          {state.error}
        </p>
      ) : null}
      <Button type="submit" disabled={pending} className="w-full">
        {pending ? "Working…" : mode === "login" ? "Sign in" : "Create workspace"}
      </Button>
      <p className="text-sm text-muted">
        {mode === "login" ? (
          <>
            No workspace yet?{" "}
            <Link href="/signup" className="text-ink underline-offset-4 hover:underline">
              Open one
            </Link>
          </>
        ) : (
          <>
            Already have an account?{" "}
            <Link href="/login" className="text-ink underline-offset-4 hover:underline">
              Sign in
            </Link>
          </>
        )}
      </p>
    </form>
  );
}
