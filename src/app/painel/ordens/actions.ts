"use server";

import { randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireBusinessAccess } from "@/lib/tenant/business-access";
import { prisma } from "@/lib/prisma";

const orderStatus = z.enum(["WAITING_EXECUTION", "IN_PROGRESS", "WAITING_MATERIAL", "COMPLETED", "CANCELLED"]);

export async function createServiceOrder(formData: FormData) {
  const context = await requireBusinessAccess("service-orders", "service-orders.manage");
  const customerId = String(formData.get("customerId") ?? "");
  const description = String(formData.get("description") ?? "").trim();
  const dueAtValue = String(formData.get("dueAt") ?? "");
  const notes = String(formData.get("notes") ?? "").trim();
  if (!customerId || description.length < 2 || description.length > 2000 || notes.length > 3000) redirect("/painel/ordens?erro=dados");
  const dueAt = dueAtValue ? new Date(`${dueAtValue}T23:59:59`) : null;
  if (dueAt && Number.isNaN(dueAt.getTime())) redirect("/painel/ordens?erro=dados");
  const customer = await prisma.customer.findFirst({ where: { id: customerId, tenantId: context.tenant.id, isArchived: false }, select: { id: true } });
  if (!customer) redirect("/painel/ordens?erro=cliente");
  await prisma.$transaction(async (transaction) => {
    const maximum = await transaction.serviceOrder.aggregate({ where: { tenantId: context.tenant.id }, _max: { number: true } });
    await transaction.serviceOrder.create({ data: { tenantId: context.tenant.id, customerId, description, notes, dueAt, number: (maximum._max.number ?? 0) + 1 } });
  });
  revalidatePath("/painel/ordens");
  redirect("/painel/ordens?salvo=1");
}

export async function updateServiceOrderStatus(formData: FormData) {
  const context = await requireBusinessAccess("service-orders", "service-orders.manage");
  const id = String(formData.get("id") ?? "");
  const status = orderStatus.safeParse(String(formData.get("status") ?? ""));
  if (!id || !status.success) redirect("/painel/ordens?erro=dados");
  const order = await prisma.serviceOrder.findFirst({ where: { id, tenantId: context.tenant.id }, select: { id: true, status: true, reviewToken: true } });
  if (!order) redirect("/painel/ordens?erro=ordem");
  const transitions: Record<string, string[]> = {
    OPEN: ["WAITING_EXECUTION", "IN_PROGRESS", "CANCELLED"],
    WAITING_EXECUTION: ["IN_PROGRESS", "WAITING_MATERIAL", "CANCELLED"],
    IN_PROGRESS: ["WAITING_MATERIAL", "COMPLETED", "CANCELLED"],
    WAITING_MATERIAL: ["IN_PROGRESS", "CANCELLED"],
  };
  if (!transitions[order.status]?.includes(status.data)) redirect("/painel/ordens?erro=transicao");
  await prisma.serviceOrder.updateMany({
    where: { id, tenantId: context.tenant.id },
    data: {
      status: status.data,
      ...(status.data === "IN_PROGRESS" ? { startedAt: new Date() } : {}),
      ...(status.data === "COMPLETED" ? { completedAt: new Date() } : {}),
      ...(status.data === "COMPLETED" && !order.reviewToken ? { reviewToken: randomBytes(24).toString("base64url") } : {}),
    },
  });
  revalidatePath("/painel/ordens");
  revalidatePath("/painel/estoque");
  redirect("/painel/ordens?salvo=1");
}
