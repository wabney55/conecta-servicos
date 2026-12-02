import "server-only";

import { prisma } from "@/lib/prisma";

export type ModuleAccessStatus =
  | "FREE"
  | "TRIAL"
  | "PLAN"
  | "ACTIVE"
  | "EXPIRED"
  | "AVAILABLE"
  | "IN_DEVELOPMENT"
  | "DISABLED";

export async function resolveModuleAccess(tenantId: string, code: string) {
  const platformModule = await prisma.platformModule.findUnique({
    where: { code },
    select: {
      id: true,
      code: true,
      name: true,
      shortDescription: true,
      description: true,
      category: true,
      iconName: true,
      isActive: true,
      availableForNewUsers: true,
      implementationReady: true,
      isFree: true,
      allowTrial: true,
      trialDays: true,
      monthlyPrice: true,
      annualPrice: true,
      oneTimePrice: true,
      sortOrder: true,
      entitlements: {
        where: { tenantId, status: { in: ["ACTIVE", "EXPIRED"] }, startsAt: { lte: new Date() } },
        orderBy: { createdAt: "desc" },
        take: 5,
        select: { source: true, status: true, endsAt: true, plan: { select: { name: true } } },
      },
      trials: { where: { tenantId }, take: 1, select: { status: true, endsAt: true } },
    },
  });
  if (!platformModule) return null;

  const now = new Date();
  const liveEntitlement = platformModule.entitlements.find((item) => item.status === "ACTIVE" && (!item.endsAt || item.endsAt > now));
  if (!platformModule.isActive) return { module: platformModule, status: "DISABLED" as const, allowed: false, endsAt: null, detail: "Desativado pela administração." };
  if (!platformModule.implementationReady) return { module: platformModule, status: "IN_DEVELOPMENT" as const, allowed: false, endsAt: null, detail: "Funcionalidade em desenvolvimento." };
  if (platformModule.isFree) return { module: platformModule, status: "FREE" as const, allowed: true, endsAt: null, detail: "Gratuito permanente." };

  if (liveEntitlement) {
    const status: ModuleAccessStatus = liveEntitlement.source === "TRIAL" ? "TRIAL" : liveEntitlement.source === "PLAN" ? "PLAN" : "ACTIVE";
    const detail = liveEntitlement.source === "TRIAL"
      ? "Em teste gratuito."
      : liveEntitlement.source === "PLAN"
        ? `Incluído no plano ${liveEntitlement.plan?.name ?? "contratado"}.`
        : liveEntitlement.source === "MANUAL" || liveEntitlement.source === "PROMOTION"
          ? "Liberado pela administração."
          : "Acesso ativo.";
    return { module: platformModule, status, allowed: true, endsAt: liveEntitlement.endsAt, detail };
  }

  const hasExpiredEntitlement = platformModule.entitlements.some((item) => item.status === "EXPIRED" || (item.endsAt && item.endsAt <= now));
  const trial = platformModule.trials[0];
  if (trial?.endsAt && trial.endsAt <= now) {
    await prisma.$transaction([
      prisma.moduleTrial.updateMany({ where: { tenantId, moduleId: platformModule.id, status: "ACTIVE", endsAt: { lte: now } }, data: { status: "EXPIRED" } }),
      prisma.moduleEntitlement.updateMany({ where: { tenantId, moduleId: platformModule.id, source: "TRIAL", status: "ACTIVE", endsAt: { lte: now } }, data: { status: "EXPIRED" } }),
    ]);
  }

  if (hasExpiredEntitlement || trial?.status === "EXPIRED" || (trial && trial.endsAt <= now)) {
    return { module: platformModule, status: "EXPIRED" as const, allowed: false, endsAt: trial?.endsAt ?? null, detail: "Seu acesso expirou. Os dados continuam guardados." };
  }
  if (!platformModule.availableForNewUsers) return { module: platformModule, status: "AVAILABLE" as const, allowed: false, endsAt: null, detail: "Não disponível para novas ativações." };
  return { module: platformModule, status: "AVAILABLE" as const, allowed: false, endsAt: null, detail: "Disponível para contratação ou teste." };
}

export async function hasModuleAccess(tenantId: string, code: string) {
  const result = await resolveModuleAccess(tenantId, code);
  return Boolean(result?.allowed);
}

export async function resolveUsageLimit(tenantId: string, key: string) {
  const tenantOverride = await prisma.tenantLimitOverride.findFirst({
    where: { tenantId, key, isActive: true },
    orderBy: { createdAt: "desc" },
    select: { value: true },
  });
  if (tenantOverride) return { value: tenantOverride.value, source: "tenantOverride" as const };

  const moduleCodeByLimit: Record<string, string> = {
    categories: "profile",
    cities: "profile",
    photos: "profile",
    employees: "employees",
  };
  const moduleCode = moduleCodeByLimit[key];
  const [tenant, module] = await Promise.all([
    prisma.tenant.findUnique({ where: { id: tenantId }, select: { currentPlanId: true } }),
    moduleCode ? prisma.platformModule.findUnique({ where: { code: moduleCode }, select: { id: true, limits: true } }) : Promise.resolve(null),
  ]);
  if (tenant?.currentPlanId && module) {
    const planModule = await prisma.planModule.findUnique({
      where: { planId_moduleId: { planId: tenant.currentPlanId, moduleId: module.id } },
      select: { included: true },
    });
    if (planModule?.included) {
      const planLimit = await prisma.planLimit.findUnique({ where: { planId_key: { planId: tenant.currentPlanId, key } }, select: { value: true } });
      if (planLimit) return { value: planLimit.value, source: "plan" as const };
    }
  }

  if (module) {
    const limits = module.limits;
    const configured = typeof limits === "object" && limits !== null && !Array.isArray(limits) ? limits[key] : undefined;
    if (typeof configured === "number" && Number.isInteger(configured) && configured >= 0) {
      return { value: configured, source: "module" as const };
    }
  }

  const defaults: Record<string, number> = { categories: 5, cities: 5, photos: 10, employees: 0 };
  return { value: defaults[key] ?? 0, source: "default" as const };
}
