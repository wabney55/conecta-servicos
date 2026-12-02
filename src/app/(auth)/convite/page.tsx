import type { Metadata } from "next";
import Link from "next/link";
import { createHash } from "node:crypto";
import { AuthShell } from "@/components/auth/auth-shell";
import { InvitationAcceptForm } from "@/components/team/invitation-accept-form";
import { getTenantContext } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";

export const metadata: Metadata = { title: "Aceitar convite" };

export default async function InvitationPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const { token } = await searchParams;
  if (!token || token.length > 100) return <InvalidInvitation />;

  const tokenHash = createHash("sha256").update(token).digest("hex");
  const invitation = await prisma.tenantInvitation.findUnique({
    where: { tokenHash },
    include: { tenant: { select: { name: true, status: true } } },
  });
  if (!invitation || invitation.acceptedAt || isExpired(invitation.expiresAt) || invitation.tenant.status !== "ACTIVE") {
    return <InvalidInvitation />;
  }

  const existingUser = await prisma.user.findUnique({ where: { email: invitation.email }, select: { id: true } });
  const context = await getTenantContext();
  const alreadySignedIn = existingUser?.id === context?.user.id;

  return (
    <AuthShell
      title="Você foi convidado."
      description={`Aceite o convite para fazer parte da equipe de ${invitation.tenant.name}.`}
      footer={<>Precisa de ajuda? <Link className="font-semibold text-emerald-900 hover:underline" href="/">Voltar ao início</Link></>}
    >
      <div className="mb-5 rounded-2xl border border-slate-200 bg-white p-4">
        <p className="text-xs font-medium text-slate-500">Convite enviado para</p>
        <p className="mt-1 text-sm font-semibold text-slate-900">{invitation.email}</p>
        <p className="mt-3 text-xs text-slate-500">Acesso como {invitation.role === "ADMIN" ? "administrador" : "colaborador"}</p>
      </div>
      {existingUser && !alreadySignedIn ? (
        <div className="space-y-3">
          <p className="rounded-xl bg-amber-50 px-3.5 py-3 text-sm leading-6 text-amber-900">Este e-mail já tem uma conta. Entre nela e abra novamente este convite para concluir.</p>
          <Link className="inline-flex min-h-12 w-full items-center justify-center rounded-full bg-emerald-950 px-5 text-sm font-semibold text-white hover:bg-emerald-900" href="/entrar">Entrar na conta</Link>
        </div>
      ) : (
        <InvitationAcceptForm needsAccount={!existingUser} token={token} />
      )}
    </AuthShell>
  );
}

function isExpired(expiresAt: Date) {
  return expiresAt.getTime() <= Date.now();
}

function InvalidInvitation() {
  return (
    <AuthShell
      title="Convite indisponível."
      description="Este link pode ter expirado ou já ter sido utilizado. Peça ao proprietário para enviar um novo convite."
      footer={<Link className="font-semibold text-emerald-900 hover:underline" href="/">Voltar ao início</Link>}
    >
      <Link className="inline-flex min-h-12 w-full items-center justify-center rounded-full border border-slate-200 bg-white px-5 text-sm font-semibold text-slate-700 hover:bg-slate-50" href="/entrar">Entrar na minha conta</Link>
    </AuthShell>
  );
}
