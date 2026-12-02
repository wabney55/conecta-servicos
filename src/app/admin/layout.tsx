import { AdminWorkspaceShell } from "@/components/admin/admin-workspace-shell";
import { requirePlatformAdmin } from "@/lib/admin/guard";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const context = await requirePlatformAdmin();
  return <AdminWorkspaceShell userName={context.user.name}>{children}</AdminWorkspaceShell>;
}
