import "server-only";

import { notFound, redirect } from "next/navigation";
import { getTenantContext } from "@/lib/auth/session";
import { hasModuleAccess } from "@/lib/monetization/access";
import { hasPermission } from "@/lib/permissions/service";
import type { PermissionCode } from "@/modules/permissions/catalog";

export async function requireBusinessAccess(moduleCode: string, permissionCode: PermissionCode) {
  const context = await getTenantContext();
  if (!context) redirect("/entrar");
  if (!(await hasPermission(context, permissionCode))) notFound();
  if (!(await hasModuleAccess(context.tenant.id, moduleCode))) {
    redirect(`/painel/modulos?modulo=${encodeURIComponent(moduleCode)}`);
  }
  return context;
}
