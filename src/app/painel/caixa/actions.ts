"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireBusinessAccess } from "@/lib/tenant/business-access";
import { prisma } from "@/lib/prisma";

const positiveAmount = z.coerce.number().positive().max(100000000);
const nonnegativeAmount = z.coerce.number().nonnegative().max(100000000);

export async function openCashRegister(formData: FormData) {
  const context = await requireBusinessAccess("cash-register", "cash.manage");
  const openingAmount = nonnegativeAmount.safeParse(formData.get("openingAmount") || 0);
  const notes = String(formData.get("notes") ?? "").trim();
  if (!openingAmount.success || notes.length > 1000) redirect("/painel/caixa?erro=dados");
  const existing = await prisma.cashRegister.findFirst({ where: { tenantId: context.tenant.id, status: "OPEN" }, select: { id: true } });
  if (existing) redirect("/painel/caixa?erro=aberto");
  await prisma.cashRegister.create({ data: { tenantId: context.tenant.id, openedById: context.user.id, openingAmount: openingAmount.data, notes } });
  revalidatePath("/painel/caixa");
  redirect("/painel/caixa?salvo=1");
}

export async function registerCashMovement(formData: FormData) {
  const context = await requireBusinessAccess("cash-register", "cash.manage");
  const registerId = String(formData.get("registerId") ?? "");
  const type = z.enum(["ENTRY", "EXIT", "WITHDRAWAL", "SUPPLY"]).safeParse(String(formData.get("type") ?? ""));
  const amount = positiveAmount.safeParse(formData.get("amount"));
  const description = String(formData.get("description") ?? "").trim();
  if (!registerId || !type.success || !amount.success || description.length < 2 || description.length > 180) redirect("/painel/caixa?erro=dados");
  const register = await prisma.cashRegister.findFirst({ where: { id: registerId, tenantId: context.tenant.id, status: "OPEN" }, select: { id: true } });
  if (!register) redirect("/painel/caixa?erro=fechado");
  await prisma.cashMovement.create({ data: { tenantId: context.tenant.id, registerId, recordedById: context.user.id, type: type.data, amount: amount.data, description } });
  revalidatePath("/painel/caixa");
  redirect("/painel/caixa?salvo=1");
}

export async function closeCashRegister(formData: FormData) {
  const context = await requireBusinessAccess("cash-register", "cash.manage");
  const registerId = String(formData.get("registerId") ?? "");
  const closingAmount = nonnegativeAmount.safeParse(formData.get("closingAmount") || 0);
  if (!registerId || !closingAmount.success) redirect("/painel/caixa?erro=dados");
  const register = await prisma.cashRegister.findFirst({ where: { id: registerId, tenantId: context.tenant.id, status: "OPEN" }, include: { movements: { select: { type: true, amount: true } } } });
  if (!register) redirect("/painel/caixa?erro=fechado");
  const movementCents = register.movements.reduce((sum, movement) => {
    const cents = Math.round(movement.amount.toNumber() * 100);
    return sum + (["ENTRY", "SUPPLY"].includes(movement.type) ? cents : -cents);
  }, 0);
  const expectedCents = Math.round(register.openingAmount.toNumber() * 100) + movementCents;
  const actualCents = Math.round(closingAmount.data * 100);
  const result = await prisma.cashRegister.updateMany({
    where: { id: registerId, tenantId: context.tenant.id, status: "OPEN" },
    data: {
      status: "CLOSED", closedById: context.user.id, closedAt: new Date(),
      closingAmount: actualCents / 100, expectedAmount: expectedCents / 100, difference: (actualCents - expectedCents) / 100,
    },
  });
  if (!result.count) redirect("/painel/caixa?erro=fechado");
  revalidatePath("/painel/caixa");
  redirect("/painel/caixa?fechado=1");
}
