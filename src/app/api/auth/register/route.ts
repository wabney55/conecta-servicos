import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { hash } from "bcryptjs";
import { registerSchema } from "@/modules/authentication/schemas";
import { defaultRoleGrants, permissionCatalog } from "@/modules/permissions/catalog";
import { createSession } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

function slugify(value: string) {
  const normalized = value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

  return `${normalized || "negocio"}-${randomBytes(3).toString("hex")}`;
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ message: "Envie os dados da conta em formato válido." }, { status: 400 });
  }

  const parsed = registerSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ message: parsed.error.issues[0]?.message ?? "Confira os dados informados." }, { status: 400 });
  }

  const email = parsed.data.email.toLowerCase();
  const passwordHash = await hash(parsed.data.password, 12);

  try {
    const { user, tenant } = await prisma.$transaction(async (transaction) => {
      const user = await transaction.user.create({
        data: {
          name: parsed.data.name,
          email,
          passwordHash,
        },
      });
      const defaultPlan = await transaction.plan.findFirst({
        where: { isDefault: true, isActive: true },
        include: { modules: { where: { included: true }, select: { moduleId: true } } },
      });
      if (!defaultPlan) throw new Error("DEFAULT_PLAN_NOT_CONFIGURED");
      const tenant = await transaction.tenant.create({
        data: {
          name: parsed.data.companyName,
          slug: slugify(parsed.data.companyName),
          currentPlanId: defaultPlan.id,
        },
      });
      const permissions = await Promise.all(
        permissionCatalog.map((permission) =>
          transaction.permission.upsert({
            where: { code: permission.code },
            update: { name: permission.name, module: permission.module, description: permission.description },
            create: permission,
          }),
        ),
      );
      const permissionIds = new Map(permissions.map((permission) => [permission.code, permission.id]));
      const roleIds = new Map<string, string>();

      for (const role of [
        { code: "owner", name: "Proprietário" },
        { code: "admin", name: "Administrador" },
        { code: "member", name: "Colaborador" },
      ] as const) {
        const createdRole = await transaction.role.create({
          data: {
            tenantId: tenant.id,
            name: role.name,
            code: role.code,
            isSystem: true,
          },
        });
        roleIds.set(role.code, createdRole.id);
        const grants = defaultRoleGrants[role.code].map((code) => ({
          roleId: createdRole.id,
          permissionId: permissionIds.get(code)!,
        }));
        await transaction.rolePermission.createMany({ data: grants });
      }

      await transaction.tenantMember.create({
        data: {
          tenantId: tenant.id,
          userId: user.id,
          role: "OWNER",
          roleId: roleIds.get("owner"),
        },
      });
      await transaction.providerProfile.create({
        data: {
          tenantId: tenant.id,
          slug: tenant.slug,
          displayName: parsed.data.companyName,
        },
      });
      const includedModuleIds = new Set(defaultPlan.modules.map((item) => item.moduleId));
      if (defaultPlan.modules.length) {
        await transaction.moduleEntitlement.createMany({
          data: defaultPlan.modules.map(({ moduleId }) => ({
            tenantId: tenant.id,
            moduleId,
            planId: defaultPlan.id,
            source: "PLAN",
            status: "ACTIVE",
          })),
        });
      }
      const freeModules = await transaction.platformModule.findMany({
        where: { isActive: true, isFree: true, implementationReady: true },
        select: { id: true },
      });
      const unplannedFreeModules = freeModules.filter(({ id }) => !includedModuleIds.has(id));
      if (unplannedFreeModules.length) {
        await transaction.moduleEntitlement.createMany({
          data: unplannedFreeModules.map(({ id }) => ({
            tenantId: tenant.id,
            moduleId: id,
            source: "FREE",
            status: "ACTIVE",
          })),
        });
      }

      return { user, tenant };
    });

    await createSession(user.id, tenant.id);
    return NextResponse.json({ message: "Conta criada." }, { status: 201 });
  } catch (error) {
    if (typeof error === "object" && error !== null && "code" in error && error.code === "P2002") {
      return NextResponse.json({ message: "Este e-mail já está cadastrado." }, { status: 409 });
    }

    return NextResponse.json({ message: "Não foi possível criar a conta agora." }, { status: 500 });
  }
}
