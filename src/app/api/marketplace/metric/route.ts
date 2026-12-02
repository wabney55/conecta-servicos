import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";

const metricSchema = z.object({ slug: z.string().min(1).max(160), type: z.enum(["view", "contact"]) });

export const runtime = "nodejs";

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return new Response(null, { status: 204 });
  }

  const parsed = metricSchema.safeParse(body);
  if (!parsed.success) return new Response(null, { status: 204 });

  const profile = await prisma.providerProfile.findFirst({
    where: { slug: parsed.data.slug, isPublished: true, tenant: { is: { status: "ACTIVE" } } },
    select: { id: true },
  });
  if (!profile) return new Response(null, { status: 204 });

  await prisma.providerProfile.update({
    where: { id: profile.id },
    data: parsed.data.type === "view" ? { profileViews: { increment: 1 } } : { contactClicks: { increment: 1 } },
  });
  return NextResponse.json({ ok: true });
}
