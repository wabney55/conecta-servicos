import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import { hash } from "bcryptjs";
import { createSession, getTenantContext } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";
import { acceptInvitationSchema } from "@/modules/authentication/invitation-schemas";

export const runtime = "nodejs";

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ message: "Convite inválido." }, { status: 400 });
  }

  const parsed = acceptInvitationSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ message: "Confira os dados do convite." }, { status: 400 });
  }

  const tokenHash = createHash("sha256").update(parsed.data.token).digest("hex");
  const invitation = await prisma.tenantInvitation.findUnique({
    where: { tokenHash },
    include: { tenant: { select: { id: true, name: true, status: true } } },
  });
  if (!invitation || invitation.acceptedAt || invitation.expiresAt.getTime() <= Date.now() || invitation.tenant.status !== "ACTIVE") {
    return NextResponse.json({ message: "Este convite expirou ou não está mais disponível." }, { status: 410 });
  }

  const existingUser = await prisma.user.findUnique({ where: { email: invitation.email } });
  const context = await getTenantContext();
  if (existingUser && context?.user.id !== existingUser.id) {
    return NextResponse.json({ message: "Entre na conta vinculada a este e-mail e abra o convite novamente." }, { status: 409 });
  }
  if (!existingUser && context) {
    return NextResponse.json({ message: "Saia da conta atual antes de aceitar este convite." }, { status: 409 });
  }
  if (!existingUser && (!parsed.data.name || !parsed.data.password)) {
    return NextResponse.json({ message: "Informe seu nome e crie uma senha para aceitar." }, { status: 400 });
  }

  const passwordHash = !existingUser && parsed.data.password ? await hash(parsed.data.password, 12) : undefined;

  try {
    const user = await prisma.$transaction(async (transaction) => {
      const currentInvitation = await transaction.tenantInvitation.findUnique({ where: { id: invitation.id } });
      if (!currentInvitation || currentInvitation.acceptedAt || currentInvitation.expiresAt.getTime() <= Date.now()) {
        throw new Error("INVITATION_UNAVAILABLE");
      }

      const user = existingUser
        ? existingUser
        : await transaction.user.create({
            data: {
              name: parsed.data.name!,
              email: invitation.email,
              passwordHash: passwordHash!,
            },
          });
      const roleCode = invitation.role.toLowerCase();
      const role = await transaction.role.findUnique({
        where: { tenantId_code: { tenantId: invitation.tenantId, code: roleCode } },
      });
      if (!role) throw new Error("ROLE_NOT_CONFIGURED");

      await transaction.tenantMember.upsert({
        where: { tenantId_userId: { tenantId: invitation.tenantId, userId: user.id } },
        create: {
          tenantId: invitation.tenantId,
          userId: user.id,
          role: invitation.role,
          roleId: role.id,
        },
        update: { isActive: true, role: invitation.role, roleId: role.id },
      });
      const updatedInvitation = await transaction.tenantInvitation.updateMany({
        where: { id: invitation.id, acceptedAt: null, expiresAt: { gt: new Date() } },
        data: { acceptedAt: new Date() },
      });
      if (updatedInvitation.count !== 1) throw new Error("INVITATION_UNAVAILABLE");

      await transaction.auditLog.create({
        data: {
          actorUserId: user.id,
          tenantId: invitation.tenantId,
          action: "TEAM_INVITATION_ACCEPTED",
          entity: "TenantInvitation",
          entityId: invitation.id,
        },
      });
      return user;
    });

    await createSession(user.id, invitation.tenantId);
    return NextResponse.json({ message: "Convite aceito." });
  } catch {
    return NextResponse.json({ message: "Não foi possível aceitar este convite. Solicite um novo link ao proprietário." }, { status: 409 });
  }
}
