import { NextResponse } from "next/server";
import { compare } from "bcryptjs";
import { loginSchema } from "@/modules/authentication/schemas";
import { createSession } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ message: "Envie os dados de acesso em formato válido." }, { status: 400 });
  }

  const parsed = loginSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ message: parsed.error.issues[0]?.message ?? "Confira os dados informados." }, { status: 400 });
  }

  const identifier = parsed.data.identifier.toLowerCase();
  const user = identifier.includes("@")
    ? await prisma.user.findUnique({ where: { email: identifier } })
    : await prisma.user.findUnique({ where: { username: identifier } });

  if (!user || !(await compare(parsed.data.password, user.passwordHash))) {
    return NextResponse.json({ message: "Usuário, e-mail ou senha incorretos." }, { status: 401 });
  }

  const membership = await prisma.tenantMember.findFirst({
    where: {
      userId: user.id,
      isActive: true,
      tenant: { is: { status: "ACTIVE" } },
    },
    include: { tenant: true },
    orderBy: { joinedAt: "asc" },
  });

  if (!membership) {
    return NextResponse.json({ message: "Sua conta não possui uma organização ativa." }, { status: 403 });
  }

  await createSession(user.id, membership.tenantId);
  return NextResponse.json({ message: "Acesso autorizado.", mustChangePassword: user.mustChangePassword });
}
