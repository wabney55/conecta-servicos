"use server";

import { randomUUID } from "node:crypto";
import { mkdir, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { del } from "@vercel/blob";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getTenantContext } from "@/lib/auth/session";
import { hasPermission } from "@/lib/permissions/service";
import { resolveUsageLimit } from "@/lib/monetization/access";
import { prisma } from "@/lib/prisma";

const storageDirectory = join(process.cwd(), "uploads");
const maxImageBytes = 5 * 1024 * 1024;
const imageKinds = ["PROFILE", "COVER", "PORTFOLIO"] as const;
type ImageKind = (typeof imageKinds)[number];

function identifyImage(bytes: Buffer) {
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "image/jpeg";
  if (bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) return "image/png";
  if (bytes.subarray(0, 4).toString("ascii") === "RIFF" && bytes.subarray(8, 12).toString("ascii") === "WEBP") return "image/webp";
  return null;
}

async function getProfileManager() {
  const context = await getTenantContext();
  if (!context) redirect("/entrar");
  if (!(await hasPermission(context, "profile.manage"))) redirect("/painel?erro=permissao");
  return context;
}

export async function uploadProfileImage(formData: FormData) {
  if (process.env.VERCEL) redirect("/painel/perfil?foto=armazenamento");
  const context = await getProfileManager();
  const kindValue = String(formData.get("kind") ?? "");
  if (!imageKinds.includes(kindValue as ImageKind)) redirect("/painel/perfil?foto=formato");
  const kind = kindValue as ImageKind;
  const file = formData.get("image");
  if (!(file instanceof File) || file.size < 1) redirect("/painel/perfil?foto=arquivo");
  if (file.size > maxImageBytes) redirect("/painel/perfil?foto=tamanho");

  const profile = await prisma.providerProfile.findUnique({ where: { tenantId: context.tenant.id }, select: { id: true, slug: true } });
  if (!profile) redirect("/painel/perfil?foto=perfil");
  const caption = String(formData.get("caption") ?? "").trim().slice(0, 120);
  let photoLimitValue: number | null = null;
  if (kind === "PORTFOLIO") {
    const photoLimit = await resolveUsageLimit(context.tenant.id, "photos");
    photoLimitValue = photoLimit.value;
    const currentCount = await prisma.providerImage.count({ where: { tenantId: context.tenant.id, profileId: profile.id, type: "PORTFOLIO" } });
    if (currentCount >= photoLimit.value) redirect("/painel/perfil?foto=limite");
  }

  const bytes = Buffer.from(await file.arrayBuffer());
  if (bytes.byteLength > maxImageBytes) redirect("/painel/perfil?foto=tamanho");
  const mimeType = identifyImage(bytes);
  if (!mimeType) redirect("/painel/perfil?foto=formato");

  const storageKey = `profiles/${context.tenant.id}/${randomUUID()}`;
  const filePath = join(storageDirectory, ...storageKey.split("/"));
  await mkdir(join(storageDirectory, "profiles", context.tenant.id), { recursive: true });
  await writeFile(filePath, bytes, { flag: "wx" });

  let replacedKeys: string[] = [];
  try {
    replacedKeys = await prisma.$transaction(async (transaction) => {
      if (kind === "PORTFOLIO") {
        const currentCount = await transaction.providerImage.count({ where: { tenantId: context.tenant.id, profileId: profile.id, type: "PORTFOLIO" } });
        if (currentCount >= (photoLimitValue ?? 0)) throw new Error("IMAGE_LIMIT");
      }
      const previous = kind === "PORTFOLIO" ? [] : await transaction.providerImage.findMany({ where: { tenantId: context.tenant.id, profileId: profile.id, type: kind }, select: { storageKey: true } });
      if (previous.length) await transaction.providerImage.deleteMany({ where: { tenantId: context.tenant.id, profileId: profile.id, type: kind } });
      const sortOrder = kind === "PORTFOLIO" ? await transaction.providerImage.count({ where: { tenantId: context.tenant.id, profileId: profile.id, type: kind } }) : 0;
      const image = await transaction.providerImage.create({ data: { tenantId: context.tenant.id, profileId: profile.id, storageKey, mimeType, size: file.size, type: kind, caption, sortOrder } });
      await transaction.auditLog.create({ data: { actorUserId: context.user.id, tenantId: context.tenant.id, action: "PROVIDER_IMAGE_UPLOADED", entity: "ProviderImage", entityId: image.id, metadata: { type: kind, size: file.size } } });
      return previous.map((item) => item.storageKey);
    }, { isolationLevel: "Serializable" });
  } catch (error) {
    await rm(filePath, { force: true });
    redirect(error instanceof Error && error.message === "IMAGE_LIMIT" ? "/painel/perfil?foto=limite" : "/painel/perfil?foto=salvar");
  }

  await Promise.all(replacedKeys.map((key) => rm(join(storageDirectory, ...key.split("/")), { force: true })));
  revalidatePath("/painel/perfil");
  revalidatePath(`/profissional/${profile.slug}`);
  redirect("/painel/perfil?imagem=salva");
}

export async function deleteProfileImage(formData: FormData) {
  const context = await getProfileManager();
  const id = String(formData.get("id") ?? "");
  if (!id) redirect("/painel/perfil?foto=imagem");
  const image = await prisma.providerImage.findFirst({ where: { id, tenantId: context.tenant.id }, include: { profile: { select: { slug: true } } } });
  if (!image) redirect("/painel/perfil?foto=imagem");
  await prisma.$transaction(async (transaction) => {
    await transaction.providerImage.deleteMany({ where: { id: image.id, tenantId: context.tenant.id } });
    await transaction.auditLog.create({ data: { actorUserId: context.user.id, tenantId: context.tenant.id, action: "PROVIDER_IMAGE_DELETED", entity: "ProviderImage", entityId: image.id, metadata: { type: image.type } } });
  });
  if (image.storageKey.startsWith("vercel/")) await del(image.storageKey.slice("vercel/".length));
  else await rm(join(storageDirectory, ...image.storageKey.split("/")), { force: true });
  revalidatePath("/painel/perfil");
  revalidatePath(`/profissional/${image.profile.slug}`);
  redirect("/painel/perfil?imagem=removida");
}
