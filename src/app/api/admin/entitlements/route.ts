import { NextResponse } from "next/server";
import { z } from "zod";
import { getTenantContext } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";

const grantSchema = z.object({
  tenantSlug: z.string().trim().min(2).max(160),
  moduleCode: z.string().min(1).max(80),
  days: z.number().int().min(1).max(3650).nullable(),
  reason: z.string().trim().min(5).max(300),
});

export const runtime = "nodejs";

export async function POST(request: Request) {
  const context = await getTenantContext();
  if (!context) return NextResponse.json({ message: "Entre na sua conta para continuar." }, { status: 401 });
  if (!context.user.isPlatformAdmin) return NextResponse.json({ message: "Acesso restrito à administração da plataforma." }, { status: 403 });

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ message: "Solicitação inválida." }, { status: 400 });
  }
  const parsed = grantSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ message: "Confira a organização, o módulo, o prazo e a justificativa." }, { status: 400 });

  const [tenant, module] = await Promise.all([
    prisma.tenant.findUnique({ where: { slug: parsed.data.tenantSlug }, select: { id: true, name: true } }),
    prisma.platformModule.findUnique({ where: { code: parsed.data.moduleCode }, select: { id: true, code: true, name: true, isActive: true, implementationReady: true } }),
  ]);
  if (!tenant) return NextResponse.json({ message: "Organização não encontrada. Confira o slug do tenant." }, { status: 404 });
  if (!module || !module.isActive || !module.implementationReady) return NextResponse.json({ message: "O módulo não está ativo ou ainda não foi implementado." }, { status: 409 });

  const now = new Date();
  const existing = await prisma.moduleEntitlement.findFirst({
    where: {
      tenantId: tenant.id,
      moduleId: module.id,
      status: "ACTIVE",
      startsAt: { lte: now },
      OR: [{ endsAt: null }, { endsAt: { gt: now } }],
    },
    select: { id: true },
  });
  if (existing) return NextResponse.json({ message: "Esta organização já tem acesso ativo a esse módulo." }, { status: 409 });

  const endsAt = parsed.data.days ? new Date(now.getTime() + parsed.data.days * 24 * 60 * 60 * 1000) : null;
  await prisma.$transaction([
    prisma.moduleEntitlement.create({
      data: {
        tenantId: tenant.id,
        moduleId: module.id,
        source: "MANUAL",
        status: "ACTIVE",
        startsAt: now,
        endsAt,
        grantReason: parsed.data.reason,
        grantedByUserId: context.user.id,
      },
    }),
    prisma.auditLog.create({
      data: {
        actorUserId: context.user.id,
        tenantId: tenant.id,
        action: "MODULE_ACCESS_GRANTED_MANUALLY",
        entity: "PlatformModule",
        entityId: module.id,
        metadata: { moduleCode: module.code, days: parsed.data.days, reason: parsed.data.reason },
      },
    }),
    prisma.auditLog.create({
      data: { actorUserId: context.user.id, action: "PLATFORM_ADMIN_MANUAL_GRANT", entity: "Tenant", entityId: tenant.id, metadata: { module: module.code } },
    }),
  ]);

  return NextResponse.json({ message: `Acesso a ${module.name} liberado para ${tenant.name}.` }, { status: 201 });
}
