import { AppShell } from "@/components/app-shell";
import { requireUser } from "@/lib/auth";

export const instant = false;

export default async function WorkspaceLayout({ children }: { children: React.ReactNode }) {
  const { user, workspace } = await requireUser();
  return (
    <AppShell user={{ name: user.name, email: user.email }} workspace={workspace}>
      {children}
    </AppShell>
  );
}
