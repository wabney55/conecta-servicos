"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireBusinessAccess } from "@/lib/tenant/business-access";
import { prisma } from "@/lib/prisma";

export async function createAppointment(formData: FormData) {
  const context = await requireBusinessAccess("schedule", "schedule.manage");
  const title = String(formData.get("title") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim();
  const address = String(formData.get("address") ?? "").trim();
  const customerId = String(formData.get("customerId") ?? "") || null;
  const assignedUserId = String(formData.get("assignedUserId") ?? "") || null;
  const startAt = new Date(String(formData.get("startAt") ?? ""));
  const endAt = new Date(String(formData.get("endAt") ?? ""));
  const notes = String(formData.get("notes") ?? "").trim();
  if (title.length < 2 || title.length > 160 || Number.isNaN(startAt.getTime()) || Number.isNaN(endAt.getTime()) || startAt >= endAt || description.length > 2000 || address.length > 240 || notes.length > 2000) redirect("/painel/agenda?erro=dados");
  if (customerId && !await prisma.customer.findFirst({ where: { id: customerId, tenantId: context.tenant.id }, select: { id: true } })) redirect("/painel/agenda?erro=vinculo");
  if (assignedUserId && !await prisma.tenantMember.findFirst({ where: { tenantId: context.tenant.id, userId: assignedUserId, isActive: true }, select: { userId: true } })) redirect("/painel/agenda?erro=vinculo");
  await prisma.appointment.create({ data: { tenantId: context.tenant.id, customerId, assignedUserId, title, description, address, startAt, endAt, notes } });
  revalidatePath("/painel/agenda");
  redirect("/painel/agenda?salvo=1");
}

export async function updateAppointmentStatus(formData: FormData) {
  const context = await requireBusinessAccess("schedule", "schedule.manage");
  const id = String(formData.get("id") ?? "");
  const status = z.enum(["CONFIRMED", "IN_PROGRESS", "COMPLETED", "CANCELLED", "NO_SHOW"]).safeParse(String(formData.get("status") ?? ""));
  if (!id || !status.success) redirect("/painel/agenda?erro=dados");
  const updated = await prisma.appointment.updateMany({ where: { id, tenantId: context.tenant.id }, data: { status: status.data } });
  if (!updated.count) redirect("/painel/agenda?erro=vinculo");
  revalidatePath("/painel/agenda");
  redirect("/painel/agenda?salvo=1");
}
