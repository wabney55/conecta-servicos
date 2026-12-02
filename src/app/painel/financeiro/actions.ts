"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireBusinessAccess } from "@/lib/tenant/business-access";
import { prisma } from "@/lib/prisma";

export async function createFinancialTransaction(formData: FormData) {
  const context = await requireBusinessAccess("finance", "finance.manage");
  const type = z.enum(["INCOME", "EXPENSE"]).safeParse(String(formData.get("type") ?? ""));
  const amount = Number(formData.get("amount"));
  const description = String(formData.get("description") ?? "").trim();
  const categoryName = String(formData.get("category") ?? "").trim();
  const dueAtValue = String(formData.get("dueAt") ?? "");
  const customerId = String(formData.get("customerId") ?? "") || null;
  const quoteId = String(formData.get("quoteId") ?? "") || null;
  const serviceOrderId = String(formData.get("serviceOrderId") ?? "") || null;
  const paymentMethod = String(formData.get("paymentMethod") ?? "").trim();
  const notes = String(formData.get("notes") ?? "").trim();
  if (!type.success || !Number.isFinite(amount) || amount <= 0 || amount > 100000000 || description.length < 2 || description.length > 180 || categoryName.length > 120 || paymentMethod.length > 80 || notes.length > 2000) redirect("/painel/financeiro?erro=dados");
  const dueAt = dueAtValue ? new Date(`${dueAtValue}T12:00:00`) : null;
  if (dueAt && Number.isNaN(dueAt.getTime())) redirect("/painel/financeiro?erro=dados");

  const [customer, quote, order] = await Promise.all([
    customerId ? prisma.customer.findFirst({ where: { id: customerId, tenantId: context.tenant.id }, select: { id: true } }) : null,
    quoteId ? prisma.quote.findFirst({ where: { id: quoteId, tenantId: context.tenant.id }, select: { id: true } }) : null,
    serviceOrderId ? prisma.serviceOrder.findFirst({ where: { id: serviceOrderId, tenantId: context.tenant.id }, select: { id: true } }) : null,
  ]);
  if ((customerId && !customer) || (quoteId && !quote) || (serviceOrderId && !order)) redirect("/painel/financeiro?erro=vinculo");

  await prisma.$transaction(async (transaction) => {
    const category = categoryName ? await transaction.financialCategory.upsert({
      where: { tenantId_name_type: { tenantId: context.tenant.id, name: categoryName, type: type.data } },
      create: { tenantId: context.tenant.id, name: categoryName, type: type.data }, update: {}, select: { id: true },
    }) : null;
    await transaction.financialTransaction.create({
      data: {
        tenantId: context.tenant.id, createdById: context.user.id, type: type.data, status: "PENDING", description,
        amount: Math.round(amount * 100) / 100, dueAt, paymentMethod, notes,
        categoryId: category?.id, customerId, quoteId, serviceOrderId,
      },
    });
  });
  revalidatePath("/painel/financeiro");
  revalidatePath("/painel/relatorios");
  redirect("/painel/financeiro?salvo=1");
}

export async function setFinancialStatus(formData: FormData) {
  const context = await requireBusinessAccess("finance", "finance.manage");
  const id = String(formData.get("id") ?? "");
  const status = z.enum(["PAID", "CANCELLED"]).safeParse(String(formData.get("status") ?? ""));
  if (!id || !status.success) redirect("/painel/financeiro?erro=dados");
  const result = await prisma.financialTransaction.updateMany({
    where: { id, tenantId: context.tenant.id, status: "PENDING" },
    data: { status: status.data, paidAt: status.data === "PAID" ? new Date() : null },
  });
  if (result.count === 0) redirect("/painel/financeiro?erro=movimento");
  revalidatePath("/painel/financeiro");
  revalidatePath("/painel/relatorios");
  redirect("/painel/financeiro?salvo=1");
}
