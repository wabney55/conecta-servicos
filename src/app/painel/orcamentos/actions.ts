"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireBusinessAccess } from "@/lib/tenant/business-access";
import { prisma } from "@/lib/prisma";

const quoteStatus = z.enum(["SENT", "AWAITING_APPROVAL", "APPROVED", "REJECTED", "CANCELLED"]);
const itemsSchema = z.array(z.object({
  name: z.string().trim().min(1).max(180),
  quantity: z.coerce.number().positive().max(100000),
  unitPrice: z.coerce.number().nonnegative().max(100000000),
})).min(1).max(100);

function readQuote(formData: FormData) {
  let rawItems: unknown;
  try { rawItems = JSON.parse(String(formData.get("items") ?? "[]")); } catch { rawItems = null; }
  const items = itemsSchema.safeParse(rawItems);
  const numberOrZero = (key: string) => {
    const value = Number(formData.get(key) ?? 0);
    return Number.isFinite(value) && value >= 0 ? value : NaN;
  };
  const parsed = z.object({
    customerId: z.string().min(1),
    description: z.string().trim().max(2000),
    laborCost: z.number().nonnegative().max(100000000),
    discount: z.number().nonnegative().max(100000000),
    validUntil: z.string(),
    paymentTerms: z.string().trim().max(1000),
    notes: z.string().trim().max(3000),
    executionDeadline: z.string().trim().max(300),
  }).safeParse({
    customerId: String(formData.get("customerId") ?? ""),
    description: String(formData.get("description") ?? ""),
    laborCost: numberOrZero("laborCost"),
    discount: numberOrZero("discount"),
    validUntil: String(formData.get("validUntil") ?? ""),
    paymentTerms: String(formData.get("paymentTerms") ?? ""),
    notes: String(formData.get("notes") ?? ""),
    executionDeadline: String(formData.get("executionDeadline") ?? ""),
  });
  return { parsed, items };
}

function calculateQuote(items: z.infer<typeof itemsSchema>, laborCost: number, discount: number) {
  const itemRows = items.map((item) => {
    const quantity = Math.round(item.quantity * 1000) / 1000;
    const unitPrice = Math.round(item.unitPrice * 100) / 100;
    const total = Math.round(quantity * unitPrice * 100) / 100;
    return { name: item.name, quantity, unitPrice, total };
  });
  const subtotalCents = itemRows.reduce((sum, item) => sum + Math.round(item.total * 100), 0) + Math.round(laborCost * 100);
  const total = Math.max(0, subtotalCents - Math.round(discount * 100)) / 100;
  return { itemRows, total };
}

async function persistQuote(formData: FormData, update = false) {
  const context = await requireBusinessAccess("quotes", "quotes.create");
  const { parsed, items } = readQuote(formData);
  if (!parsed.success || !items.success) redirect("/painel/orcamentos?erro=dados");
  const customer = await prisma.customer.findFirst({ where: { id: parsed.data.customerId, tenantId: context.tenant.id, isArchived: false }, select: { id: true } });
  if (!customer) redirect("/painel/orcamentos?erro=cliente");
  const { itemRows, total } = calculateQuote(items.data, parsed.data.laborCost, parsed.data.discount);
  const validUntil = parsed.data.validUntil ? new Date(`${parsed.data.validUntil}T23:59:59`) : null;
  if (validUntil && Number.isNaN(validUntil.getTime())) redirect("/painel/orcamentos?erro=dados");
  const id = String(formData.get("id") ?? "");

  try {
    await prisma.$transaction(async (transaction) => {
      if (update) {
        const current = await transaction.quote.findFirst({ where: { id, tenantId: context.tenant.id, status: "DRAFT" }, select: { id: true } });
        if (!current) throw new Error("QUOTE_NOT_EDITABLE");
        await transaction.quoteItem.deleteMany({ where: { quoteId: id } });
        await transaction.quote.update({
          where: { id },
          data: {
            customerId: customer.id, description: parsed.data.description, laborCost: parsed.data.laborCost,
            discount: parsed.data.discount, total, validUntil, paymentTerms: parsed.data.paymentTerms,
            notes: parsed.data.notes, executionDeadline: parsed.data.executionDeadline,
            items: { create: itemRows },
          },
        });
      } else {
        const maximum = await transaction.quote.aggregate({ where: { tenantId: context.tenant.id }, _max: { number: true } });
        await transaction.quote.create({
          data: {
            tenantId: context.tenant.id, customerId: customer.id, number: (maximum._max.number ?? 0) + 1,
            description: parsed.data.description, laborCost: parsed.data.laborCost, discount: parsed.data.discount,
            total, validUntil, paymentTerms: parsed.data.paymentTerms, notes: parsed.data.notes,
            executionDeadline: parsed.data.executionDeadline, items: { create: itemRows },
          },
        });
      }
    });
  } catch {
    redirect(`/painel/orcamentos?erro=${update ? "edicao" : "numero"}`);
  }
  revalidatePath("/painel/orcamentos");
  redirect("/painel/orcamentos?salvo=1");
}

export async function createQuote(formData: FormData) { await persistQuote(formData); }
export async function updateQuote(formData: FormData) { await persistQuote(formData, true); }

export async function updateQuoteStatus(formData: FormData) {
  const id = String(formData.get("id") ?? "");
  const parsedStatus = quoteStatus.safeParse(String(formData.get("status") ?? ""));
  if (!id || !parsedStatus.success) redirect("/painel/orcamentos?erro=dados");
  const permission = ["APPROVED", "REJECTED"].includes(parsedStatus.data) ? "quotes.approve" : "quotes.create";
  const context = await requireBusinessAccess("quotes", permission);
  const quote = await prisma.quote.findFirst({ where: { id, tenantId: context.tenant.id }, select: { id: true, status: true, validUntil: true } });
  if (!quote) redirect("/painel/orcamentos?erro=orcamento");
  if (parsedStatus.data === "APPROVED" && quote.validUntil && quote.validUntil < new Date()) redirect("/painel/orcamentos?erro=expirado");
  const allowed: Record<string, string[]> = {
    DRAFT: ["SENT", "AWAITING_APPROVAL", "CANCELLED"],
    SENT: ["AWAITING_APPROVAL", "APPROVED", "REJECTED", "CANCELLED"],
    AWAITING_APPROVAL: ["APPROVED", "REJECTED", "CANCELLED"],
  };
  if (!allowed[quote.status]?.includes(parsedStatus.data)) redirect("/painel/orcamentos?erro=transicao");
  await prisma.quote.updateMany({ where: { id, tenantId: context.tenant.id }, data: { status: parsedStatus.data } });
  revalidatePath("/painel/orcamentos");
  redirect("/painel/orcamentos?salvo=1");
}

export async function duplicateQuote(formData: FormData) {
  const context = await requireBusinessAccess("quotes", "quotes.create");
  const id = String(formData.get("id") ?? "");
  const source = await prisma.quote.findFirst({ where: { id, tenantId: context.tenant.id }, include: { items: true } });
  if (!source) redirect("/painel/orcamentos?erro=orcamento");
  await prisma.$transaction(async (transaction) => {
    const maximum = await transaction.quote.aggregate({ where: { tenantId: context.tenant.id }, _max: { number: true } });
    await transaction.quote.create({
      data: {
        tenantId: context.tenant.id, customerId: source.customerId, number: (maximum._max.number ?? 0) + 1,
        description: source.description, laborCost: source.laborCost, discount: source.discount,
        total: source.total, validUntil: source.validUntil, paymentTerms: source.paymentTerms,
        notes: source.notes, executionDeadline: source.executionDeadline,
        items: { create: source.items.map(({ name, quantity, unitPrice, total }) => ({ name, quantity, unitPrice, total })) },
      },
    });
  });
  revalidatePath("/painel/orcamentos");
  redirect("/painel/orcamentos?salvo=1");
}

export async function convertQuoteToOrder(formData: FormData) {
  const context = await requireBusinessAccess("service-orders", "service-orders.manage");
  await requireBusinessAccess("quotes", "quotes.approve");
  const id = String(formData.get("id") ?? "");
  const source = await prisma.quote.findFirst({ where: { id, tenantId: context.tenant.id, status: "APPROVED" }, include: { items: true } });
  if (!source) redirect("/painel/orcamentos?erro=conversao");
  try {
    await prisma.$transaction(async (transaction) => {
      const maximum = await transaction.serviceOrder.aggregate({ where: { tenantId: context.tenant.id }, _max: { number: true } });
      await transaction.serviceOrder.create({
        data: {
          tenantId: context.tenant.id, customerId: source.customerId, quoteId: source.id,
          number: (maximum._max.number ?? 0) + 1, description: source.description,
          total: source.total, status: "OPEN", notes: source.notes,
          items: { create: source.items.map(({ name, quantity, unitPrice, total }) => ({ name, quantity, unitPrice, total })) },
        },
      });
    });
  } catch {
    redirect("/painel/orcamentos?erro=conversao");
  }
  revalidatePath("/painel/orcamentos");
  revalidatePath("/painel/ordens");
  redirect("/painel/ordens?salvo=1");
}
