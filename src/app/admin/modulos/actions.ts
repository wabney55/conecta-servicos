"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requirePlatformAdmin } from "@/lib/admin/guard";
import { prisma } from "@/lib/prisma";

const limitsSchema = z.record(z.string(), z.number().int().nonnegative().max(10000));
const moduleLimitFields: Record<string, string[]> = {
  profile: ["categories", "cities", "photos"],
  employees: ["employees"],
};

function numberOrNull(value: FormDataEntryValue | null) {
  if (typeof value !== "string" || !value.trim()) return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : NaN;
}

export async function updateModuleConfiguration(formData: FormData) {
  const context = await requirePlatformAdmin();
  const id = String(formData.get("moduleId") ?? "");
  const platformModule = await prisma.platformModule.findUnique({ where: { id } });
  if (!platformModule) redirect("/admin/modulos?erro=modulo");

  const isActive = formData.get("isActive") === "on";
  const requestedAvailability = formData.get("availableForNewUsers") === "on";
  const isFree = formData.get("isFree") === "on" && platformModule.implementationReady;
  const allowTrial = formData.get("allowTrial") === "on" && !isFree && platformModule.implementationReady;
  const trialDaysRaw = Number(formData.get("trialDays"));
  const trialDays = allowTrial && Number.isInteger(trialDaysRaw) && trialDaysRaw > 0 && trialDaysRaw <= 365 ? trialDaysRaw : null;
  if (allowTrial && !trialDays) redirect("/admin/modulos?erro=trial");
  const monthlyPrice = numberOrNull(formData.get("monthlyPrice"));
  const annualPrice = numberOrNull(formData.get("annualPrice"));
  const oneTimePrice = numberOrNull(formData.get("oneTimePrice"));
  let limits: z.infer<typeof limitsSchema>;
  const fields = moduleLimitFields[platformModule.code];
  if (fields) {
    const values = Object.fromEntries(fields.map((key) => {
      const raw = String(formData.get(`limit_${key}`) ?? "").trim();
      return [key, raw ? Number(raw) : Number.NaN];
    }));
    const parsed = limitsSchema.safeParse(values);
    if (!parsed.success) redirect("/admin/modulos?erro=limites");
    limits = parsed.data;
  } else {
    try {
      const parsed = limitsSchema.safeParse(JSON.parse(String(formData.get("limits") ?? "{}")));
      if (!parsed.success) redirect("/admin/modulos?erro=limites");
      limits = parsed.data;
    } catch {
      redirect("/admin/modulos?erro=limites");
    }
  }
  if ([monthlyPrice, annualPrice, oneTimePrice].some((price) => Number.isNaN(price))) redirect("/admin/modulos?erro=preco");

  const availableForNewUsers = platformModule.implementationReady && requestedAvailability;
  await prisma.$transaction(async (transaction) => {
    await transaction.platformModule.update({
      where: { id },
      data: {
        isActive,
        availableForNewUsers,
        isFree,
        allowTrial,
        trialDays,
        monthlyPrice,
        annualPrice,
        oneTimePrice,
        limits,
      },
    });
    if (isFree) {
      const existing = await transaction.moduleEntitlement.findMany({
        where: { moduleId: id, source: "FREE", status: "ACTIVE" },
        select: { tenantId: true },
      });
      const existingTenantIds = new Set(existing.map((item) => item.tenantId));
      const tenants = await transaction.tenant.findMany({
        where: existingTenantIds.size ? { id: { notIn: [...existingTenantIds] } } : {},
        select: { id: true },
      });
      if (tenants.length) {
        await transaction.moduleEntitlement.createMany({
          data: tenants.map((tenant) => ({
            tenantId: tenant.id,
            moduleId: id,
            source: "FREE",
            status: "ACTIVE",
            startsAt: new Date(),
            grantReason: "Módulo configurado como gratuito permanente.",
            grantedByUserId: context.user.id,
          })),
        });
      }
    }
    await transaction.auditLog.create({
      data: {
        actorUserId: context.user.id,
        action: "PLATFORM_MODULE_CONFIGURATION_UPDATED",
        entity: "PlatformModule",
        entityId: id,
        metadata: { isActive, availableForNewUsers, isFree, allowTrial, trialDays },
      },
    });
  });

  revalidatePath("/admin/modulos");
  revalidatePath("/painel/modulos");
  redirect("/admin/modulos?salvo=1");
}
