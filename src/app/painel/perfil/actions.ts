"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getTenantContext } from "@/lib/auth/session";
import { hasPermission } from "@/lib/permissions/service";
import { resolveUsageLimit } from "@/lib/monetization/access";
import { prisma } from "@/lib/prisma";
import { providerProfileSchema } from "@/modules/marketplace/schemas";

function slugify(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

function parseCities(value: string) {
  if (!value.trim()) return [];

  const entries = value.split(/[,\n;]/).map((item) => item.trim()).filter(Boolean);
  return entries.map((entry) => {
    const match = entry.match(/^(.+?)\s*-\s*([a-z]{2})$/i);
    if (!match) return null;
    return { name: match[1].trim(), code: match[2].toUpperCase() };
  });
}

export async function saveProviderProfile(formData: FormData) {
  const context = await getTenantContext();
  if (!context) redirect("/entrar");
  if (!(await hasPermission(context, "profile.manage"))) redirect("/painel?erro=permissao");

  const parsed = providerProfileSchema.safeParse({
    displayName: String(formData.get("displayName") ?? ""),
    bio: String(formData.get("bio") ?? ""),
    phone: String(formData.get("phone") ?? ""),
    whatsapp: String(formData.get("whatsapp") ?? ""),
    categoryIds: formData.getAll("categoryIds").map(String),
    citiesText: String(formData.get("citiesText") ?? ""),
    isPublished: formData.get("isPublished") === "on",
  });
  if (!parsed.success) redirect("/painel/perfil?erro=dados");
  if (new Set(parsed.data.categoryIds).size !== parsed.data.categoryIds.length) redirect("/painel/perfil?erro=categorias");

  const cityPairs = parseCities(parsed.data.citiesText);
  if (cityPairs.some((city) => city === null)) redirect("/painel/perfil?erro=cidades");
  const uniqueCities = new Map(cityPairs.filter((city) => city !== null).map((city) => [`${city.code}:${slugify(city.name)}`, city]));
  const [categoryLimit, cityLimit] = await Promise.all([
    resolveUsageLimit(context.tenant.id, "categories"),
    resolveUsageLimit(context.tenant.id, "cities"),
  ]);
  if (parsed.data.categoryIds.length > categoryLimit.value) redirect("/painel/perfil?erro=limite-categorias");
  if (uniqueCities.size > cityLimit.value) redirect("/painel/perfil?erro=limite-cidades");
  if (parsed.data.isPublished && (!parsed.data.categoryIds.length || !uniqueCities.size || !parsed.data.whatsapp)) {
    redirect("/painel/perfil?erro=publicacao");
  }

  const [profile, categories, states] = await Promise.all([
    prisma.providerProfile.findUnique({ where: { tenantId: context.tenant.id }, select: { id: true, slug: true } }),
    prisma.serviceCategory.count({ where: { id: { in: parsed.data.categoryIds }, isActive: true } }),
    prisma.state.findMany({ where: { code: { in: [...uniqueCities.values()].map((city) => city.code) } }, select: { code: true } }),
  ]);
  if (!profile) redirect("/painel/perfil?erro=perfil");
  if (categories !== parsed.data.categoryIds.length) redirect("/painel/perfil?erro=categorias");
  if (states.length !== new Set([...uniqueCities.values()].map((city) => city.code)).size) redirect("/painel/perfil?erro=estado");

  await prisma.$transaction(async (transaction) => {
    await transaction.providerProfile.update({
      where: { tenantId: context.tenant.id },
      data: {
        displayName: parsed.data.displayName,
        bio: parsed.data.bio,
        phone: parsed.data.phone?.trim() || null,
        whatsapp: parsed.data.whatsapp?.trim() || null,
        isPublished: parsed.data.isPublished,
      },
    });
    await transaction.providerCategory.deleteMany({ where: { tenantId: context.tenant.id, profileId: profile.id } });
    if (parsed.data.categoryIds.length) {
      await transaction.providerCategory.createMany({
        data: parsed.data.categoryIds.map((categoryId) => ({ tenantId: context.tenant.id, profileId: profile.id, categoryId })),
      });
    }
    await transaction.providerCity.deleteMany({ where: { tenantId: context.tenant.id, profileId: profile.id } });
    for (const city of uniqueCities.values()) {
      const state = await transaction.state.findUniqueOrThrow({ where: { code: city.code }, select: { id: true } });
      const savedCity = await transaction.city.upsert({
        where: { stateId_slug: { stateId: state.id, slug: slugify(city.name) } },
        create: { stateId: state.id, name: city.name, slug: slugify(city.name) },
        update: { name: city.name },
        select: { id: true },
      });
      await transaction.providerCity.create({ data: { tenantId: context.tenant.id, profileId: profile.id, cityId: savedCity.id } });
    }
    await transaction.auditLog.create({
      data: {
        actorUserId: context.user.id,
        tenantId: context.tenant.id,
        action: "PROVIDER_PROFILE_UPDATED",
        entity: "ProviderProfile",
        entityId: profile.id,
        metadata: { isPublished: parsed.data.isPublished },
      },
    });
  });

  revalidatePath("/painel/perfil");
  revalidatePath("/profissionais");
  revalidatePath(`/profissional/${profile.slug}`);
  redirect("/painel/perfil?salvo=1");
}
