"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requirePlatformAdmin } from "@/lib/admin/guard";
import { resolveUsageLimit } from "@/lib/monetization/access";
import { prisma } from "@/lib/prisma";

const grantSchema = z.object({
  tenantId: z.string().min(1),
  value: z.number().int().min(1).max(500),
  reason: z.string().trim().min(5).max(300),
});

async function saveLimitChange<T>(operation: () => Promise<T>) {
  try {
    return await operation();
  } catch {
    redirect("/admin/limites?erro=salvar");
  }
}

export async function grantExtraCategories(formData: FormData) {
  const context = await requirePlatformAdmin();
  const parsed = grantSchema.safeParse({
    tenantId: String(formData.get("tenantId") ?? ""),
    value: Number(formData.get("value")),
    reason: String(formData.get("reason") ?? ""),
  });
  if (!parsed.success) redirect("/admin/limites?erro=dados");

  const tenant = await prisma.tenant.findUnique({ where: { id: parsed.data.tenantId }, select: { id: true, name: true } });
  if (!tenant) redirect("/admin/limites?erro=cliente");
  const currentLimit = await resolveUsageLimit(tenant.id, "categories");
  if (parsed.data.value <= currentLimit.value) redirect(`/admin/limites?erro=aumentar&atual=${currentLimit.value}`);

  await saveLimitChange(() => prisma.$transaction(async (transaction) => {
    await transaction.tenantLimitOverride.updateMany({
      where: { tenantId: tenant.id, key: "categories", isActive: true },
      data: { isActive: false },
    });
    const override = await transaction.tenantLimitOverride.create({
      data: {
        tenantId: tenant.id,
        key: "categories",
        value: parsed.data.value,
        reason: parsed.data.reason,
        createdByUserId: context.user.id,
      },
    });
    await transaction.auditLog.create({
      data: {
        actorUserId: context.user.id,
        tenantId: tenant.id,
        action: "TENANT_CATEGORY_LIMIT_RAISED",
        entity: "TenantLimitOverride",
        entityId: override.id,
        metadata: { value: override.value, reason: override.reason },
      },
    });
  }));

  revalidatePath("/admin/limites");
  revalidatePath("/painel/perfil");
  redirect("/admin/limites?salvo=1");
}

export async function revokeExtraCategories(formData: FormData) {
  const context = await requirePlatformAdmin();
  const overrideId = String(formData.get("overrideId") ?? "");
  if (!overrideId) redirect("/admin/limites?erro=nao-encontrado");

  const revoked = await saveLimitChange(() => prisma.$transaction(async (transaction) => {
    const override = await transaction.tenantLimitOverride.findFirst({
      where: { id: overrideId, key: "categories", isActive: true },
      select: { id: true, tenantId: true, value: true },
    });
    if (!override) return false;
    await transaction.tenantLimitOverride.update({ where: { id: override.id }, data: { isActive: false } });
    await transaction.auditLog.create({
      data: {
        actorUserId: context.user.id,
        tenantId: override.tenantId,
        action: "TENANT_CATEGORY_LIMIT_REVOKED",
        entity: "TenantLimitOverride",
        entityId: override.id,
        metadata: { previousValue: override.value },
      },
    });
    return true;
  }));
  if (!revoked) redirect("/admin/limites?erro=nao-encontrado");

  revalidatePath("/admin/limites");
  revalidatePath("/painel/perfil");
  redirect("/admin/limites?revogado=1");
}
