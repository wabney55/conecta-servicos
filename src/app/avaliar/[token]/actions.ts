"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { hasModuleAccess } from "@/lib/monetization/access";
import { prisma } from "@/lib/prisma";

const reviewInput = z.object({
  token: z.string().min(20).max(100),
  rating: z.coerce.number().int().min(1).max(5),
  comment: z.string().trim().max(1500).default(""),
});

export async function submitReview(formData: FormData) {
  const parsed = reviewInput.safeParse({
    token: formData.get("token"),
    rating: formData.get("rating"),
    comment: formData.get("comment") ?? "",
  });
  if (!parsed.success) redirect("/profissionais");

  const order = await prisma.serviceOrder.findFirst({
    where: { reviewToken: parsed.data.token, status: "COMPLETED", tenant: { status: "ACTIVE" } },
    select: { id: true, tenantId: true, review: { select: { id: true } } },
  });
  if (!order || !(await hasModuleAccess(order.tenantId, "reviews"))) redirect("/profissionais");
  if (order.review) redirect(`/avaliar/${parsed.data.token}?enviado=1`);

  try {
    await prisma.$transaction(async (transaction) => {
      const review = await transaction.review.create({
        data: {
          tenantId: order.tenantId,
          serviceOrderId: order.id,
          rating: parsed.data.rating,
          comment: parsed.data.comment,
        },
      });
      await transaction.auditLog.create({
        data: {
          tenantId: order.tenantId,
          action: "REVIEW_SUBMITTED",
          entity: "Review",
          entityId: review.id,
          metadata: { rating: review.rating, serviceOrderId: order.id },
        },
      });
    });
  } catch {
    const existing = await prisma.review.findUnique({ where: { serviceOrderId: order.id }, select: { id: true } });
    if (!existing) redirect(`/avaliar/${parsed.data.token}?erro=1`);
  }

  redirect(`/avaliar/${parsed.data.token}?enviado=1`);
}
