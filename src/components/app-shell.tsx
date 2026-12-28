import { Suspense } from "react";
import { logout } from "@/server/auth-actions";
import type { Workspace } from "@/lib/db";
import { Wordmark } from "@/components/wordmark";
import { WorkspaceNav } from "@/components/workspace-nav";

export function AppShell({
  user,
  workspace,
  children,
}: {
  user: { name: string; email: string };
  workspace: Workspace;
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-full lg:grid lg:grid-cols-[232px_minmax(0,1fr)]">
      <aside className="flex flex-col border-b border-line bg-paper lg:min-h-full lg:border-r lg:border-b-0">
        <div className="flex items-center justify-between gap-4 px-5 py-5 lg:block">
          <Wordmark href="/home" />
          <p className="mt-2 hidden truncate text-xs text-muted lg:block">{workspace.name}</p>
          <div className="lg:hidden">
            <Suspense fallback={null}>
              <WorkspaceNav />
            </Suspense>
          </div>
        </div>
        <div className="hidden px-3 lg:block">
          <Suspense fallback={null}>
            <WorkspaceNav />
          </Suspense>
        </div>
        <div className="mt-auto hidden border-t border-line px-5 py-4 lg:block">
          <p className="truncate text-sm">{user.name}</p>
          <p className="truncate text-xs text-muted">{user.email}</p>
          <form action={logout} className="mt-3">
            <button className="cursor-pointer text-sm text-muted underline-offset-4 hover:text-ink hover:underline" type="submit">
              Sign out
            </button>
          </form>
        </div>
      </aside>
      <div className="min-w-0">
        <div className="flex items-center justify-between border-b border-line px-5 py-3 lg:hidden">
          <p className="truncate text-sm text-muted">{workspace.name}</p>
          <form action={logout}>
            <button className="cursor-pointer text-sm text-muted" type="submit">
              Sign out
            </button>
          </form>
        </div>
        <div className="px-5 py-8 sm:px-8">{children}</div>
      </div>
    </div>
  );
}

export function PageIntro({
  kicker,
  title,
  lede,
  actions,
}: {
  kicker?: string;
  title: string;
  lede?: string;
  actions?: React.ReactNode;
}) {
  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
      <div>
        {kicker ? <p className="text-xs tracking-[0.16em] text-muted uppercase">{kicker}</p> : null}
        <h1 className="mt-1 font-serif text-4xl tracking-tight">{title}</h1>
        {lede ? <p className="mt-2 max-w-2xl text-sm leading-6 text-muted">{lede}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  );
}

export function EmptyState({ title, body, action }: { title: string; body: string; action?: React.ReactNode }) {
  return (
    <div className="border border-dashed border-line-strong bg-raised px-6 py-10">
      <h2 className="font-serif text-2xl">{title}</h2>
      <p className="mt-2 max-w-lg text-sm leading-6 text-muted">{body}</p>
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  );
}
