"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireBusinessAccess } from "@/lib/tenant/business-access";

export async function setReviewPublished(formData: FormData) {
  const context = await requireBusinessAccess("reviews", "reviews.manage");
  const id = String(formData.get("id") ?? "");
  const isPublished = formData.get("published") === "true";
  if (!id) redirect("/painel/avaliacoes?erro=avaliacao");

  const review = await prisma.review.findFirst({ where: { id, tenantId: context.tenant.id }, select: { id: true, isPublished: true, rating: true } });
  if (!review) redirect("/painel/avaliacoes?erro=avaliacao");
  if (review.isPublished !== isPublished) {
    await prisma.$transaction(async (transaction) => {
      await transaction.review.update({ where: { id: review.id }, data: { isPublished } });
      await transaction.auditLog.create({
        data: { actorUserId: context.user.id, tenantId: context.tenant.id, action: isPublished ? "REVIEW_PUBLISHED" : "REVIEW_HIDDEN", entity: "Review", entityId: review.id, metadata: { rating: review.rating } },
      });
    });
  }

  const profile = await prisma.providerProfile.findUnique({ where: { tenantId: context.tenant.id }, select: { slug: true } });
  revalidatePath("/painel/avaliacoes");
  if (profile) revalidatePath(`/profissional/${profile.slug}`);
  redirect("/painel/avaliacoes?atualizado=1");
}
