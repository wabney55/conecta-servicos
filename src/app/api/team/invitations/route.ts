import { createHash, randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { getTenantContext } from "@/lib/auth/session";
import { hasModuleAccess } from "@/lib/monetization/access";
import { requirePermission } from "@/lib/permissions/service";
import { invitationSchema } from "@/modules/authentication/invitation-schemas";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const context = await getTenantContext();
  if (!context) return NextResponse.json({ message: "Entre na sua conta para continuar." }, { status: 401 });
  if (!(await hasModuleAccess(context.tenant.id, "employees"))) {
    return NextResponse.json({ message: "Ative o módulo Equipe e funcionários para convidar colaboradores." }, { status: 402 });
  }

  try {
    await requirePermission(context, "team.manage");
  } catch {
    return NextResponse.json({ message: "Você não pode gerenciar a equipe desta organização." }, { status: 403 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ message: "Envie os dados do convite em formato válido." }, { status: 400 });
  }

  const parsed = invitationSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ message: parsed.error.issues[0]?.message ?? "Confira os dados do convite." }, { status: 400 });
  }

  const email = parsed.data.email.toLowerCase();
  const existingMember = await prisma.tenantMember.findFirst({
    where: { tenantId: context.tenant.id, user: { email }, isActive: true },
    select: { userId: true },
  });
  if (existingMember) {
    return NextResponse.json({ message: "Essa pessoa já faz parte da equipe." }, { status: 409 });
  }

  const token = randomBytes(32).toString("base64url");
  const tokenHash = createHash("sha256").update(token).digest("hex");
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

  await prisma.$transaction(async (transaction) => {
    await transaction.tenantInvitation.deleteMany({
      where: { tenantId: context.tenant.id, email, acceptedAt: null, expiresAt: { lte: new Date() } },
    });
    await transaction.tenantInvitation.create({
      data: {
        tenantId: context.tenant.id,
        invitedByUserId: context.user.id,
        email,
        role: parsed.data.role,
        tokenHash,
        expiresAt,
      },
    });
    await transaction.auditLog.create({
      data: {
        actorUserId: context.user.id,
        tenantId: context.tenant.id,
        action: "TEAM_INVITATION_CREATED",
        entity: "TenantInvitation",
        metadata: { email, role: parsed.data.role },
      },
    });
  });

  const baseUrl = (process.env.APP_BASE_URL ?? new URL(request.url).origin).replace(/\/$/, "");
  return NextResponse.json({
    inviteUrl: `${baseUrl}/convite?token=${encodeURIComponent(token)}`,
    expiresAt: expiresAt.toISOString(),
  }, { status: 201 });
}
