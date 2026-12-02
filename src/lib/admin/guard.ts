import "server-only";

import { notFound, redirect } from "next/navigation";
import { getTenantContext } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";

export async function requirePlatformAdmin() {
  const context = await getTenantContext();
  if (!context) redirect("/entrar");
  if (!context.user.isPlatformAdmin) notFound();
  return context;
}

export async function auditPlatformAdminAccess(actorUserId: string, action: string, entity: string) {
  await prisma.auditLog.create({
    data: { actorUserId, action, entity },
  });
}
