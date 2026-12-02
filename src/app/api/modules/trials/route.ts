import { NextResponse } from "next/server";
import { z } from "zod";
import { getTenantContext } from "@/lib/auth/session";
import { resolveModuleAccess } from "@/lib/monetization/access";
import { prisma } from "@/lib/prisma";

const trialRequestSchema = z.object({ code: z.string().min(1).max(80) });

export const runtime = "nodejs";

export async function POST(request: Request) {
  const context = await getTenantContext();
  if (!context) return NextResponse.json({ message: "Entre na sua conta para continuar." }, { status: 401 });
  if (context.role !== "OWNER") return NextResponse.json({ message: "Somente o proprietário pode iniciar um teste." }, { status: 403 });

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ message: "Solicitação inválida." }, { status: 400 });
  }
  const parsed = trialRequestSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ message: "Módulo inválido." }, { status: 400 });

  const platformModule = await prisma.platformModule.findUnique({ where: { code: parsed.data.code } });
  if (!platformModule || !platformModule.isActive || !platformModule.availableForNewUsers || !platformModule.implementationReady || platformModule.isFree || !platformModule.allowTrial || !platformModule.trialDays || platformModule.trialDays < 1) {
    return NextResponse.json({ message: "Este módulo não possui teste gratuito disponível." }, { status: 409 });
  }

  const currentAccess = await resolveModuleAccess(context.tenant.id, platformModule.code);
  if (currentAccess?.allowed) return NextResponse.json({ message: "Sua organização já tem acesso ativo a este módulo." }, { status: 409 });

  const existingTrial = await prisma.moduleTrial.findUnique({
    where: { tenantId_moduleId: { tenantId: context.tenant.id, moduleId: platformModule.id } },
  });
  if (existingTrial) return NextResponse.json({ message: "Este teste já foi utilizado nesta organização." }, { status: 409 });

  const startsAt = new Date();
  const endsAt = new Date(startsAt.getTime() + platformModule.trialDays * 24 * 60 * 60 * 1000);
  try {
    await prisma.$transaction(async (transaction) => {
      await transaction.moduleTrial.create({
        data: { tenantId: context.tenant.id, moduleId: platformModule.id, startsAt, endsAt, activatedById: context.user.id },
      });
      await transaction.moduleEntitlement.create({
        data: {
          tenantId: context.tenant.id,
          moduleId: platformModule.id,
          source: "TRIAL",
          status: "ACTIVE",
          startsAt,
          endsAt,
          grantReason: `Teste gratuito de ${platformModule.trialDays} dias.`,
        },
      });
      await transaction.auditLog.create({
        data: {
          actorUserId: context.user.id,
          tenantId: context.tenant.id,
          action: "MODULE_TRIAL_STARTED",
          entity: "PlatformModule",
          entityId: platformModule.id,
          metadata: { code: platformModule.code, endsAt: endsAt.toISOString() },
        },
      });
    });
  } catch {
    return NextResponse.json({ message: "O teste já foi utilizado ou não pôde ser iniciado." }, { status: 409 });
  }

  return NextResponse.json({ endsAt: endsAt.toISOString(), message: "Teste iniciado." }, { status: 201 });
}
