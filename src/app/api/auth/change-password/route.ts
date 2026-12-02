import { NextResponse } from "next/server";
import { compare, hash } from "bcryptjs";
import { z } from "zod";
import { getTenantContext } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1).max(72),
  newPassword: z.string().min(12, "Use pelo menos 12 caracteres.").max(72),
});

export async function POST(request: Request) {
  const context = await getTenantContext({ allowPasswordChange: true });
  if (!context) return NextResponse.json({ message: "Entre novamente para continuar." }, { status: 401 });

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ message: "Envie os dados em formato válido." }, { status: 400 });
  }

  const parsed = changePasswordSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ message: parsed.error.issues[0]?.message ?? "Confira a nova senha." }, { status: 400 });
  }

  const user = await prisma.user.findUnique({ where: { id: context.user.id } });
  if (!user || !(await compare(parsed.data.currentPassword, user.passwordHash))) {
    return NextResponse.json({ message: "A senha atual está incorreta." }, { status: 401 });
  }

  await prisma.user.update({
    where: { id: user.id },
    data: { passwordHash: await hash(parsed.data.newPassword, 12), mustChangePassword: false },
  });

  return NextResponse.json({ message: "Senha atualizada." });
}
