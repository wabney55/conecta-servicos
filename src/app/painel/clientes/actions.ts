"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireBusinessAccess } from "@/lib/tenant/business-access";
import { prisma } from "@/lib/prisma";

const customerSchema = z.object({
  name: z.string().trim().min(2).max(120),
  document: z.string().trim().max(24).optional(),
  phone: z.string().trim().max(40).optional(),
  whatsapp: z.string().trim().max(40).optional(),
  email: z.union([z.literal(""), z.string().trim().email().max(254)]).optional(),
  address: z.string().trim().max(240).optional(),
  city: z.string().trim().max(120).optional(),
  notes: z.string().trim().max(2000).optional(),
});

function readCustomer(formData: FormData) {
  const value = (key: string) => String(formData.get(key) ?? "").trim();
  return customerSchema.safeParse({
    name: value("name"),
    document: value("document") || undefined,
    phone: value("phone") || undefined,
    whatsapp: value("whatsapp") || undefined,
    email: value("email"),
    address: value("address") || undefined,
    city: value("city") || undefined,
    notes: value("notes") || undefined,
  });
}

export async function createCustomer(formData: FormData) {
  const context = await requireBusinessAccess("customers", "customers.create");
  const parsed = readCustomer(formData);
  if (!parsed.success) redirect("/painel/clientes?erro=dados");
  const data = { ...parsed.data, document: parsed.data.document || null, email: parsed.data.email || null };
  try {
    await prisma.customer.create({ data: { ...data, tenantId: context.tenant.id } });
  } catch {
    redirect("/painel/clientes?erro=documento");
  }
  revalidatePath("/painel/clientes");
  redirect("/painel/clientes?salvo=1");
}

export async function updateCustomer(formData: FormData) {
  const context = await requireBusinessAccess("customers", "customers.update");
  const id = String(formData.get("id") ?? "");
  const parsed = readCustomer(formData);
  if (!id || !parsed.success) redirect("/painel/clientes?erro=dados");
  try {
    await prisma.customer.updateMany({
      where: { id, tenantId: context.tenant.id },
      data: { ...parsed.data, document: parsed.data.document || null, email: parsed.data.email || null },
    });
  } catch {
    redirect("/painel/clientes?erro=documento");
  }
  revalidatePath("/painel/clientes");
  redirect("/painel/clientes?salvo=1");
}

export async function setCustomerArchived(formData: FormData) {
  const context = await requireBusinessAccess("customers", "customers.update");
  const id = String(formData.get("id") ?? "");
  const isArchived = String(formData.get("isArchived")) === "true";
  if (!id) redirect("/painel/clientes?erro=dados");
  await prisma.customer.updateMany({ where: { id, tenantId: context.tenant.id }, data: { isArchived } });
  revalidatePath("/painel/clientes");
  redirect("/painel/clientes?salvo=1");
}
