"use server";

import { randomUUID } from "node:crypto";
import { mkdir, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { del } from "@vercel/blob";
import { revalidatePath } from "next/cache";
import { notFound, redirect } from "next/navigation";
import { requireBusinessAccess } from "@/lib/tenant/business-access";
import { prisma } from "@/lib/prisma";

const storageDirectory = join(process.cwd(), "uploads");
const imageExtensions = [".jpg", ".jpeg", ".png", ".webp"];

function configuredLimit(limits: unknown, key: string, fallback: number) {
  if (typeof limits !== "object" || limits === null || Array.isArray(limits)) return fallback;
  const value = (limits as Record<string, unknown>)[key];
  return typeof value === "number" && Number.isInteger(value) && value > 0 ? value : fallback;
}

function identifyFile(bytes: Buffer) {
  if (bytes.subarray(0, 5).toString("ascii") === "%PDF-") return { mimeType: "application/pdf", extensions: [".pdf"] };
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return { mimeType: "image/jpeg", extensions: imageExtensions.slice(0, 2) };
  if (bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) return { mimeType: "image/png", extensions: [".png"] };
  if (bytes.subarray(0, 4).toString("ascii") === "RIFF" && bytes.subarray(8, 12).toString("ascii") === "WEBP") return { mimeType: "image/webp", extensions: [".webp"] };
  return null;
}

async function readEntity(tenantId: string, selection: string) {
  if (!selection || selection === "GENERAL") return { entityType: "GENERAL" as const, entityId: null, entityName: "Geral" };
  const separator = selection.indexOf(":");
  if (separator < 1) return null;
  const type = selection.slice(0, separator);
  const id = selection.slice(separator + 1);
  if (!id) return null;

  if (type === "CUSTOMER") {
    const customer = await prisma.customer.findFirst({ where: { id, tenantId, isArchived: false }, select: { name: true } });
    return customer ? { entityType: "CUSTOMER" as const, entityId: id, entityName: customer.name } : null;
  }
  if (type === "QUOTE") {
    const quote = await prisma.quote.findFirst({ where: { id, tenantId }, select: { number: true, customer: { select: { name: true } } } });
    return quote ? { entityType: "QUOTE" as const, entityId: id, entityName: `Orçamento #${quote.number} · ${quote.customer.name}` } : null;
  }
  if (type === "SERVICE_ORDER") {
    const order = await prisma.serviceOrder.findFirst({ where: { id, tenantId }, select: { number: true, customer: { select: { name: true } } } });
    return order ? { entityType: "SERVICE_ORDER" as const, entityId: id, entityName: `Ordem #${order.number} · ${order.customer.name}` } : null;
  }
  return null;
}

export async function uploadDocument(formData: FormData) {
  if (process.env.VERCEL) redirect("/painel/documentos?erro=armazenamento");
  const context = await requireBusinessAccess("documents", "documents.manage");
  const file = formData.get("document");
  if (!(file instanceof File) || file.size < 1) redirect("/painel/documentos?erro=arquivo");

  const platformModule = await prisma.platformModule.findUnique({ where: { code: "documents" }, select: { limits: true } });
  const maxFileBytes = configuredLimit(platformModule?.limits, "maxFileSizeMb", 10) * 1024 * 1024;
  const maxStorageBytes = configuredLimit(platformModule?.limits, "storageMb", 100) * 1024 * 1024;
  if (file.size > maxFileBytes) redirect("/painel/documentos?erro=tamanho");

  const currentUsage = await prisma.document.aggregate({ where: { tenantId: context.tenant.id }, _sum: { size: true } });
  if ((currentUsage._sum.size ?? 0) + file.size > maxStorageBytes) redirect("/painel/documentos?erro=limite-armazenamento");

  const bytes = Buffer.from(await file.arrayBuffer());
  const detected = identifyFile(bytes);
  const extension = file.name.slice(file.name.lastIndexOf(".")).toLowerCase();
  if (!detected || !detected.extensions.includes(extension)) redirect("/painel/documentos?erro=formato");

  const association = await readEntity(context.tenant.id, String(formData.get("entity") ?? "GENERAL"));
  if (!association) redirect("/painel/documentos?erro=associacao");

  const fileName = file.name
    .replace(/[\\/:*?"<>|\u0000-\u001f]/g, "_")
    .trim()
    .slice(0, 180) || "documento";
  const storageKey = randomUUID();
  const filePath = join(process.cwd(), "uploads", storageKey);

  await mkdir(storageDirectory, { recursive: true });
  await writeFile(filePath, bytes, { flag: "wx" });
  try {
    await prisma.$transaction(async (transaction) => {
      const document = await transaction.document.create({
        data: {
          tenantId: context.tenant.id,
          uploadedById: context.user.id,
          fileName,
          storageKey,
          mimeType: detected.mimeType,
          size: file.size,
          ...association,
        },
      });
      await transaction.auditLog.create({
        data: {
          actorUserId: context.user.id,
          tenantId: context.tenant.id,
          action: "DOCUMENT_UPLOADED",
          entity: "Document",
          entityId: document.id,
          metadata: { fileName, size: file.size, entityType: association.entityType },
        },
      });
    });
  } catch {
    await rm(filePath, { force: true });
    redirect("/painel/documentos?erro=salvar");
  }

  revalidatePath("/painel/documentos");
  redirect("/painel/documentos?salvo=1");
}

export async function deleteDocument(formData: FormData) {
  const context = await requireBusinessAccess("documents", "documents.manage");
  const id = String(formData.get("id") ?? "");
  if (!id) notFound();
  const document = await prisma.document.findFirst({ where: { id, tenantId: context.tenant.id } });
  if (!document) notFound();

  await prisma.$transaction(async (transaction) => {
    await transaction.document.deleteMany({ where: { id, tenantId: context.tenant.id } });
    await transaction.auditLog.create({
      data: {
        actorUserId: context.user.id,
        tenantId: context.tenant.id,
        action: "DOCUMENT_DELETED",
        entity: "Document",
        entityId: document.id,
        metadata: { fileName: document.fileName, size: document.size },
      },
    });
  });

  if (document.storageKey.startsWith("vercel/")) await del(document.storageKey.slice("vercel/".length));
  else await rm(join(process.cwd(), "uploads", document.storageKey), { force: true });
  revalidatePath("/painel/documentos");
  redirect("/painel/documentos?removido=1");
}
