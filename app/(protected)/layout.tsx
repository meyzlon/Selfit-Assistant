import { AppShell } from "@/components/layout/app-shell";
import { requirePageSession } from "@/lib/auth/session";

export default async function ProtectedLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await requirePageSession();
  return <AppShell user={session}>{children}</AppShell>;
}
