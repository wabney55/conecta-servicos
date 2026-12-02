"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requirePlatformAdmin } from "@/lib/admin/guard";
import { prisma } from "@/lib/prisma";

const planDataSchema = z.object({
  name: z.string().trim().min(2).max(80),
  slug: z.string().trim().min(2).max(100).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Use apenas letras minúsculas, números e hífens."),
  description: z.string().trim().max(500),
  monthlyPrice: z.number().nonnegative().nullable(),
  annualPrice: z.number().nonnegative().nullable(),
  userLimit: z.number().int().min(1).max(10000),
  trialDays: z.number().int().min(1).max(365).nullable(),
  moduleIds: z.array(z.string()).max(50),
  isActive: z.boolean(),
  isDefault: z.boolean(),
  limits: z.record(z.string(), z.number().int().nonnegative().max(10000)),
});

function planLimitValues(formData: FormData) {
  const fields = ["categories", "cities", "photos", "employees"] as const;
  return Object.fromEntries(fields.map((key) => {
    const raw = String(formData.get(`limit_${key}`) ?? "").trim();
    return [key, raw ? Number(raw) : Number.NaN];
  }));
}

function readPlanData(formData: FormData) {
  const nullableNumber = (name: string) => {
    const raw = String(formData.get(name) ?? "").trim();
    return raw ? Number(raw) : null;
  };
  return planDataSchema.safeParse({
    name: String(formData.get("name") ?? ""),
    slug: String(formData.get("slug") ?? ""),
    description: String(formData.get("description") ?? ""),
    monthlyPrice: nullableNumber("monthlyPrice"),
    annualPrice: nullableNumber("annualPrice"),
    userLimit: Number(formData.get("userLimit")),
    trialDays: nullableNumber("trialDays"),
    moduleIds: [...new Set(formData.getAll("moduleIds").map(String))],
    isActive: formData.get("isActive") === "on",
    isDefault: formData.get("isDefault") === "on",
    limits: planLimitValues(formData),
  });
}

function databaseErrorCode(error: unknown) {
  return error && typeof error === "object" && "code" in error && typeof error.code === "string" ? error.code : null;
}

async function savePlan<T>(operation: () => Promise<T>) {
  try {
    return await operation();
  } catch (error) {
    const code = databaseErrorCode(error);
    if (code === "P2002") redirect("/admin/planos?erro=slug");
    if (code === "P2025") redirect("/admin/planos?erro=nao-encontrado");
    redirect("/admin/planos?erro=salvar");
  }
}

async function validateModules(moduleIds: string[]) {
  const modules = await prisma.platformModule.findMany({
    where: { id: { in: moduleIds }, isActive: true, implementationReady: true },
    select: { id: true },
  });
  return modules.length === new Set(moduleIds).size;
}

export async function createPlan(formData: FormData) {
  const context = await requirePlatformAdmin();
  const parsed = readPlanData(formData);
  if (!parsed || !parsed.success) redirect("/admin/planos?erro=dados");
  if (!(await validateModules(parsed.data.moduleIds))) redirect("/admin/planos?erro=modulos");
  if (await prisma.plan.findUnique({ where: { slug: parsed.data.slug }, select: { id: true } })) redirect("/admin/planos?erro=slug");

  await savePlan(() => prisma.$transaction(async (transaction) => {
    if (parsed.data.isDefault) await transaction.plan.updateMany({ data: { isDefault: false } });
    const plan = await transaction.plan.create({
      data: {
        name: parsed.data.name,
        slug: parsed.data.slug,
        description: parsed.data.description,
        monthlyPrice: parsed.data.monthlyPrice,
        annualPrice: parsed.data.annualPrice,
        userLimit: parsed.data.userLimit,
        trialDays: parsed.data.trialDays,
        isActive: parsed.data.isActive,
        isDefault: parsed.data.isDefault,
      },
    });
    if (parsed.data.moduleIds.length) {
      await transaction.planModule.createMany({ data: parsed.data.moduleIds.map((moduleId) => ({ planId: plan.id, moduleId })) });
    }
    const limits = Object.entries(parsed.data.limits).map(([key, value]) => ({ planId: plan.id, key, value }));
    if (limits.length) await transaction.planLimit.createMany({ data: limits });
    await transaction.auditLog.create({ data: { actorUserId: context.user.id, action: "PLAN_CREATED", entity: "Plan", entityId: plan.id, metadata: { slug: plan.slug } } });
  }));

  revalidatePath("/admin/planos");
  redirect("/admin/planos?salvo=1");
}

export async function updatePlan(formData: FormData) {
  const context = await requirePlatformAdmin();
  const id = String(formData.get("planId") ?? "");
  const parsed = readPlanData(formData);
  if (!id || !parsed || !parsed.success) redirect("/admin/planos?erro=dados");
  if (!(await validateModules(parsed.data.moduleIds))) redirect("/admin/planos?erro=modulos");
  const existingSlug = await prisma.plan.findUnique({ where: { slug: parsed.data.slug }, select: { id: true } });
  if (existingSlug && existingSlug.id !== id) redirect("/admin/planos?erro=slug");

  await savePlan(() => prisma.$transaction(async (transaction) => {
    if (parsed.data.isDefault) await transaction.plan.updateMany({ where: { id: { not: id } }, data: { isDefault: false } });
    const plan = await transaction.plan.update({
      where: { id },
      data: {
        name: parsed.data.name,
        slug: parsed.data.slug,
        description: parsed.data.description,
        monthlyPrice: parsed.data.monthlyPrice,
        annualPrice: parsed.data.annualPrice,
        userLimit: parsed.data.userLimit,
        trialDays: parsed.data.trialDays,
        isActive: parsed.data.isActive,
        isDefault: parsed.data.isDefault,
      },
    });
    await transaction.planModule.deleteMany({ where: { planId: id } });
    if (parsed.data.moduleIds.length) {
      await transaction.planModule.createMany({ data: parsed.data.moduleIds.map((moduleId) => ({ planId: id, moduleId })) });
    }
    await transaction.planLimit.deleteMany({ where: { planId: id } });
    const limits = Object.entries(parsed.data.limits).map(([key, value]) => ({ planId: id, key, value }));
    if (limits.length) await transaction.planLimit.createMany({ data: limits });
    const tenants = await transaction.tenant.findMany({ where: { currentPlanId: id }, select: { id: true } });
    const included = new Set(parsed.data.moduleIds);
    for (const tenant of tenants) {
      const currentRights = await transaction.moduleEntitlement.findMany({
        where: { tenantId: tenant.id, planId: id, source: "PLAN", status: "ACTIVE" },
        select: { id: true, moduleId: true },
      });
      const currentModuleIds = new Set(currentRights.map((right) => right.moduleId));
      const added = parsed.data.moduleIds.filter((moduleId) => !currentModuleIds.has(moduleId));
      if (added.length) {
        await transaction.moduleEntitlement.createMany({
          data: added.map((moduleId) => ({ tenantId: tenant.id, moduleId, planId: id, source: "PLAN", status: "ACTIVE" })),
        });
      }
      const removedEntitlementIds = currentRights.filter((right) => !included.has(right.moduleId)).map((right) => right.id);
      if (removedEntitlementIds.length) {
        await transaction.moduleEntitlement.updateMany({ where: { id: { in: removedEntitlementIds } }, data: { status: "CANCELLED" } });
      }
    }
    await transaction.auditLog.create({ data: { actorUserId: context.user.id, action: "PLAN_UPDATED", entity: "Plan", entityId: plan.id, metadata: { slug: plan.slug } } });
  }));

  revalidatePath("/admin/planos");
  redirect("/admin/planos?salvo=1");
}
