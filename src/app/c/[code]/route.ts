import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(request: Request, { params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const campaign = await prisma.marketingCampaign.findFirst({
    where: { code, isActive: true, tenant: { status: "ACTIVE", providerProfile: { is: { isPublished: true } } } },
    select: { id: true, tenant: { select: { providerProfile: { select: { slug: true } } } } },
  });
  const slug = campaign?.tenant.providerProfile?.slug;
  if (!campaign || !slug) return NextResponse.redirect(new URL("/profissionais", request.url));

  const updated = await prisma.marketingCampaign.updateMany({ where: { id: campaign.id, isActive: true }, data: { clicks: { increment: 1 } } });
  if (!updated.count) return NextResponse.redirect(new URL("/profissionais", request.url));
  return NextResponse.redirect(new URL(`/profissional/${slug}`, request.url));
}
