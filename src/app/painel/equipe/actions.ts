"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getTenantContext } from "@/lib/auth/session";
import { hasModuleAccess } from "@/lib/monetization/access";
import { hasPermission } from "@/lib/permissions/service";
import { permissionCatalog } from "@/modules/permissions/catalog";
import { prisma } from "@/lib/prisma";

export async function updateMemberPermission(formData: FormData) {
  const context = await getTenantContext();
  if (!context) redirect("/entrar");
  if (!(await hasPermission(context, "team.manage"))) redirect("/painel?erro=permissao");
  if (!(await hasModuleAccess(context.tenant.id, "employees"))) redirect("/painel/modulos?bloqueado=equipe");

  const userId = String(formData.get("userId") ?? "");
  const permissionCode = String(formData.get("permissionCode") ?? "");
  const decision = String(formData.get("decision") ?? "inherit");
  if (userId === context.user.id) redirect("/painel/equipe?erro=proprio-acesso");
  if (!permissionCatalog.some((permission) => permission.code === permissionCode)) redirect("/painel/equipe?erro=permissao-invalida");
  if (!["inherit", "allow", "deny"].includes(decision)) redirect("/painel/equipe?erro=decisao-invalida");

  const member = await prisma.tenantMember.findUnique({
    where: { tenantId_userId: { tenantId: context.tenant.id, userId } },
    select: { role: true },
  });
  if (!member || member.role === "OWNER") redirect("/painel/equipe?erro=membro-invalido");

  const permission = await prisma.permission.findUnique({ where: { code: permissionCode }, select: { id: true } });
  if (!permission) redirect("/painel/equipe?erro=permissao-invalida");

  const where = {
    tenantId_userId_permissionId: {
      tenantId: context.tenant.id,
      userId,
      permissionId: permission.id,
    },
  };

  if (decision === "inherit") {
    await prisma.userPermission.deleteMany({
      where: { tenantId: context.tenant.id, userId, permissionId: permission.id },
    });
  } else {
    await prisma.userPermission.upsert({
      where,
      create: {
        tenantId: context.tenant.id,
        userId,
        permissionId: permission.id,
        allowed: decision === "allow",
      },
      update: { allowed: decision === "allow" },
    });
  }

  await prisma.auditLog.create({
    data: {
      actorUserId: context.user.id,
      tenantId: context.tenant.id,
      action: "MEMBER_PERMISSION_CHANGED",
      entity: "TenantMember",
      entityId: userId,
      metadata: { permissionCode, decision },
    },
  });
  revalidatePath("/painel/equipe");
  redirect("/painel/equipe?salvo=1");
}

export async function removeMember(formData: FormData) {
  const context = await getTenantContext();
  if (!context) redirect("/entrar");
  if (context.role !== "OWNER") redirect("/painel?erro=permissao");

  const userId = String(formData.get("userId") ?? "");
  const member = await prisma.tenantMember.findUnique({
    where: { tenantId_userId: { tenantId: context.tenant.id, userId } },
    select: { role: true },
  });
  if (!member || member.role === "OWNER" || userId === context.user.id) redirect("/painel/equipe?erro=membro-invalido");

  await prisma.$transaction([
    prisma.auditLog.create({
      data: {
        actorUserId: context.user.id,
        tenantId: context.tenant.id,
        action: "TEAM_MEMBER_REMOVED",
        entity: "TenantMember",
        entityId: userId,
      },
    }),
    prisma.tenantMember.delete({ where: { tenantId_userId: { tenantId: context.tenant.id, userId } } }),
  ]);

  revalidatePath("/painel/equipe");
  redirect("/painel/equipe?removido=1");
}
