import { AppShell } from "@/src/components/layout/AppShell";
import { AuthGuard } from "@/src/components/layout/AuthGuard";

export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <AuthGuard>
      <AppShell>{children}</AppShell>
    </AuthGuard>
  );
}
