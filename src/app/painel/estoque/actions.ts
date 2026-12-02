"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireBusinessAccess } from "@/lib/tenant/business-access";
import { prisma } from "@/lib/prisma";

const numberField = (value: FormDataEntryValue | null) => {
  if (value === null || value === "") return 0;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : Number.NaN;
};

export async function createProduct(formData: FormData) {
  const context = await requireBusinessAccess("inventory", "inventory.manage");
  const parsed = z.object({
    name: z.string().trim().min(2).max(140), code: z.string().trim().max(80), category: z.string().trim().max(100), supplier: z.string().trim().max(140),
    unit: z.string().trim().min(1).max(12), cost: z.number().nonnegative().max(100000000), salePrice: z.number().nonnegative().max(100000000),
    quantity: z.number().nonnegative().max(100000000), minimum: z.number().nonnegative().max(100000000), location: z.string().trim().max(140),
  }).safeParse({
    name: String(formData.get("name") ?? ""), code: String(formData.get("code") ?? "").trim(), category: String(formData.get("category") ?? "").trim(), supplier: String(formData.get("supplier") ?? "").trim(),
    unit: String(formData.get("unit") ?? "un").trim(), cost: numberField(formData.get("cost")), salePrice: numberField(formData.get("salePrice")),
    quantity: numberField(formData.get("quantity")), minimum: numberField(formData.get("minimum")), location: String(formData.get("location") ?? "").trim(),
  });
  if (!parsed.success) redirect("/painel/estoque?erro=dados");

  try {
    await prisma.$transaction(async (transaction) => {
      const category = parsed.data.category ? await transaction.productCategory.upsert({
        where: { tenantId_name: { tenantId: context.tenant.id, name: parsed.data.category } },
        create: { tenantId: context.tenant.id, name: parsed.data.category }, update: {}, select: { id: true },
      }) : null;
      const priorSupplier = parsed.data.supplier ? await transaction.supplier.findFirst({ where: { tenantId: context.tenant.id, name: parsed.data.supplier }, select: { id: true } }) : null;
      const supplier = parsed.data.supplier ? priorSupplier ?? await transaction.supplier.create({ data: { tenantId: context.tenant.id, name: parsed.data.supplier }, select: { id: true } }) : null;
      const product = await transaction.product.create({
        data: {
          tenantId: context.tenant.id, name: parsed.data.name, code: parsed.data.code || null, categoryId: category?.id, supplierId: supplier?.id,
          unit: parsed.data.unit, cost: parsed.data.cost, salePrice: parsed.data.salePrice || null,
          quantity: parsed.data.quantity, minimum: parsed.data.minimum, location: parsed.data.location,
        },
      });
      if (parsed.data.quantity > 0) {
        await transaction.stockMovement.create({
          data: { tenantId: context.tenant.id, productId: product.id, recordedById: context.user.id, type: "ENTRY", quantity: parsed.data.quantity, reason: "Saldo inicial do cadastro." },
        });
      }
    });
  } catch {
    redirect("/painel/estoque?erro=codigo");
  }
  revalidatePath("/painel/estoque");
  redirect("/painel/estoque?salvo=1");
}

export async function registerStockMovement(formData: FormData) {
  const context = await requireBusinessAccess("inventory", "inventory.manage");
  const productId = String(formData.get("productId") ?? "");
  const type = z.enum(["ENTRY", "EXIT", "ADJUSTMENT", "LOSS", "RETURN", "SERVICE_CONSUMPTION"]).safeParse(String(formData.get("type") ?? ""));
  const amount = numberField(formData.get("quantity"));
  const reason = String(formData.get("reason") ?? "").trim();
  const serviceOrderId = String(formData.get("serviceOrderId") ?? "") || null;
  if (!productId || !type.success || !Number.isFinite(amount) || amount === 0 || reason.length > 500) redirect("/painel/estoque?erro=dados");
  if (type.data !== "ADJUSTMENT" && amount < 0) redirect("/painel/estoque?erro=dados");
  const outbound = ["EXIT", "LOSS", "SERVICE_CONSUMPTION"].includes(type.data);
  const delta = type.data === "ADJUSTMENT" ? amount : outbound ? -amount : amount;

  try {
    await prisma.$transaction(async (transaction) => {
      const product = await transaction.product.findFirst({ where: { id: productId, tenantId: context.tenant.id, isArchived: false }, select: { id: true } });
      if (!product) throw new Error("PRODUCT_NOT_FOUND");
      if (serviceOrderId) {
        const order = await transaction.serviceOrder.findFirst({ where: { id: serviceOrderId, tenantId: context.tenant.id, status: { notIn: ["COMPLETED", "CANCELLED"] } }, select: { id: true } });
        if (!order) throw new Error("ORDER_NOT_FOUND");
      }
      const changed = await transaction.product.updateMany({
        where: { id: product.id, tenantId: context.tenant.id, isArchived: false, ...(delta < 0 ? { quantity: { gte: -delta } } : {}) },
        data: { quantity: { increment: delta } },
      });
      if (!changed.count) throw new Error("INSUFFICIENT_STOCK");
      await transaction.stockMovement.create({
        data: { tenantId: context.tenant.id, productId, serviceOrderId, recordedById: context.user.id, type: type.data, quantity: delta, reason },
      });
    });
  } catch {
    redirect("/painel/estoque?erro=movimento");
  }
  revalidatePath("/painel/estoque");
  revalidatePath("/painel/ordens");
  redirect("/painel/estoque?salvo=1");
}

export async function updateProduct(formData: FormData) {
  const context = await requireBusinessAccess("inventory", "inventory.manage");
  const id = String(formData.get("id") ?? "");
  const parsed = z.object({
    name: z.string().trim().min(2).max(140), code: z.string().trim().max(80), category: z.string().trim().max(100), supplier: z.string().trim().max(140),
    unit: z.string().trim().min(1).max(12), cost: z.number().nonnegative().max(100000000), salePrice: z.number().nonnegative().max(100000000),
    minimum: z.number().nonnegative().max(100000000), location: z.string().trim().max(140),
  }).safeParse({
    name: String(formData.get("name") ?? ""), code: String(formData.get("code") ?? "").trim(), category: String(formData.get("category") ?? "").trim(), supplier: String(formData.get("supplier") ?? "").trim(),
    unit: String(formData.get("unit") ?? "un").trim(), cost: numberField(formData.get("cost")), salePrice: numberField(formData.get("salePrice")),
    minimum: numberField(formData.get("minimum")), location: String(formData.get("location") ?? "").trim(),
  });
  if (!id || !parsed.success) redirect("/painel/estoque?erro=dados");
  try {
    await prisma.$transaction(async (transaction) => {
      const existing = await transaction.product.findFirst({ where: { id, tenantId: context.tenant.id }, select: { id: true } });
      if (!existing) throw new Error("PRODUCT_NOT_FOUND");
      const category = parsed.data.category ? await transaction.productCategory.upsert({
        where: { tenantId_name: { tenantId: context.tenant.id, name: parsed.data.category } },
        create: { tenantId: context.tenant.id, name: parsed.data.category }, update: {}, select: { id: true },
      }) : null;
      const priorSupplier = parsed.data.supplier ? await transaction.supplier.findFirst({ where: { tenantId: context.tenant.id, name: parsed.data.supplier }, select: { id: true } }) : null;
      const supplier = parsed.data.supplier ? priorSupplier ?? await transaction.supplier.create({ data: { tenantId: context.tenant.id, name: parsed.data.supplier }, select: { id: true } }) : null;
      await transaction.product.update({ where: { id }, data: {
        name: parsed.data.name, code: parsed.data.code || null, categoryId: category?.id ?? null, supplierId: supplier?.id ?? null,
        unit: parsed.data.unit, cost: parsed.data.cost, salePrice: parsed.data.salePrice || null, minimum: parsed.data.minimum, location: parsed.data.location,
      } });
    });
  } catch {
    redirect("/painel/estoque?erro=codigo");
  }
  revalidatePath("/painel/estoque");
  redirect("/painel/estoque?salvo=1");
}

export async function setProductArchived(formData: FormData) {
  const context = await requireBusinessAccess("inventory", "inventory.manage");
  const id = String(formData.get("id") ?? "");
  const isArchived = String(formData.get("isArchived")) === "true";
  if (!id) redirect("/painel/estoque?erro=dados");
  await prisma.product.updateMany({ where: { id, tenantId: context.tenant.id }, data: { isArchived } });
  revalidatePath("/painel/estoque");
  redirect("/painel/estoque?salvo=1");
}
