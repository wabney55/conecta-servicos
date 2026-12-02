import "server-only";

import type { PermissionCode } from "@/modules/permissions/catalog";
import { prisma } from "@/lib/prisma";
import type { getTenantContext } from "@/lib/auth/session";

export type TenantContext = NonNullable<Awaited<ReturnType<typeof getTenantContext>>>;

export async function hasPermission(context: TenantContext, code: PermissionCode) {
  if (context.role === "OWNER") return true;

  const permission = await prisma.permission.findUnique({
    where: { code },
    select: { id: true },
  });
  if (!permission) return false;

  const override = await prisma.userPermission.findUnique({
    where: {
      tenantId_userId_permissionId: {
        tenantId: context.tenant.id,
        userId: context.user.id,
        permissionId: permission.id,
      },
    },
    select: { allowed: true },
  });

  if (override) return override.allowed;
  if (!context.roleId) return false;

  const grant = await prisma.rolePermission.findUnique({
    where: {
      roleId_permissionId: {
        roleId: context.roleId,
        permissionId: permission.id,
      },
    },
    select: { roleId: true },
  });

  return Boolean(grant);
}

export async function requirePermission(context: TenantContext, code: PermissionCode) {
  if (!(await hasPermission(context, code))) {
    throw new Error("Você não tem permissão para executar esta ação.");
  }
}

export function isPlatformAdmin(context: TenantContext) {
  return context.user.isPlatformAdmin;
}
