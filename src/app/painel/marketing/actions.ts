"use server";

import { randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireBusinessAccess } from "@/lib/tenant/business-access";

const campaignSchema = z.string().trim().min(2).max(80);
const fallbackCampaignLimit = 20;

async function getCampaignLimit() {
  const platformModule = await prisma.platformModule.findUnique({ where: { code: "marketing" }, select: { limits: true } });
  const limits = platformModule?.limits;
  if (typeof limits === "object" && limits !== null && !Array.isArray(limits)) {
    const value = limits.maxActiveCampaigns;
    if (typeof value === "number" && Number.isInteger(value) && value > 0) return value;
  }
  return fallbackCampaignLimit;
}

export async function createCampaign(formData: FormData) {
  const context = await requireBusinessAccess("marketing", "marketing.manage");
  const parsedName = campaignSchema.safeParse(formData.get("name"));
  if (!parsedName.success) redirect("/painel/marketing?erro=nome");

  const [profile, limit] = await Promise.all([
    prisma.providerProfile.findFirst({ where: { tenantId: context.tenant.id, isPublished: true, tenant: { status: "ACTIVE" } }, select: { slug: true } }),
    getCampaignLimit(),
  ]);
  if (!profile) redirect("/painel/marketing?erro=perfil");

  try {
    await prisma.$transaction(async (transaction) => {
      const activeCount = await transaction.marketingCampaign.count({ where: { tenantId: context.tenant.id, isActive: true } });
      if (activeCount >= limit) throw new Error("CAMPAIGN_LIMIT");
      const campaign = await transaction.marketingCampaign.create({
        data: {
          tenantId: context.tenant.id,
          createdById: context.user.id,
          code: randomBytes(9).toString("base64url"),
          name: parsedName.data,
        },
      });
      await transaction.auditLog.create({
        data: { actorUserId: context.user.id, tenantId: context.tenant.id, action: "MARKETING_CAMPAIGN_CREATED", entity: "MarketingCampaign", entityId: campaign.id, metadata: { name: campaign.name } },
      });
    }, { isolationLevel: "Serializable" });
  } catch (error) {
    redirect(error instanceof Error && error.message === "CAMPAIGN_LIMIT" ? "/painel/marketing?erro=limite" : "/painel/marketing?erro=salvar");
  }

  revalidatePath("/painel/marketing");
  redirect("/painel/marketing?salvo=1");
}

export async function setCampaignActive(formData: FormData) {
  const context = await requireBusinessAccess("marketing", "marketing.manage");
  const id = String(formData.get("id") ?? "");
  const shouldActivate = formData.get("active") === "true";
  if (!id) redirect("/painel/marketing?erro=campanha");

  try {
    await prisma.$transaction(async (transaction) => {
      const campaign = await transaction.marketingCampaign.findFirst({ where: { id, tenantId: context.tenant.id }, select: { id: true, name: true, isActive: true } });
      if (!campaign) throw new Error("CAMPAIGN_NOT_FOUND");
      if (campaign.isActive === shouldActivate) return;
      if (shouldActivate) {
        const [activeCount, limit] = await Promise.all([
          transaction.marketingCampaign.count({ where: { tenantId: context.tenant.id, isActive: true } }),
          getCampaignLimit(),
        ]);
        if (activeCount >= limit) throw new Error("CAMPAIGN_LIMIT");
      }
      await transaction.marketingCampaign.update({ where: { id: campaign.id }, data: { isActive: shouldActivate } });
      await transaction.auditLog.create({
        data: { actorUserId: context.user.id, tenantId: context.tenant.id, action: shouldActivate ? "MARKETING_CAMPAIGN_ACTIVATED" : "MARKETING_CAMPAIGN_PAUSED", entity: "MarketingCampaign", entityId: campaign.id, metadata: { name: campaign.name } },
      });
    }, { isolationLevel: "Serializable" });
  } catch (error) {
    const code = error instanceof Error && error.message === "CAMPAIGN_LIMIT" ? "limite" : "campanha";
    redirect(`/painel/marketing?erro=${code}`);
  }

  revalidatePath("/painel/marketing");
  redirect("/painel/marketing?atualizado=1");
}
