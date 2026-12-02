import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft, Check, CircleHelp, Shield, UserRoundMinus, UsersRound } from "lucide-react";
import { InviteForm } from "@/components/team/invite-form";
import { getTenantContext } from "@/lib/auth/session";
import { hasModuleAccess } from "@/lib/monetization/access";
import { hasPermission } from "@/lib/permissions/service";
import { permissionCatalog } from "@/modules/permissions/catalog";
import { prisma } from "@/lib/prisma";
import { removeMember, updateMemberPermission } from "./actions";

export const metadata: Metadata = { title: "Equipe" };

const roleLabels = { OWNER: "Proprietário", ADMIN: "Administrador", MEMBER: "Colaborador" } as const;

export default async function TeamPage({
  searchParams,
}: {
  searchParams: Promise<{ salvo?: string; removido?: string; erro?: string }>;
}) {
  const context = await getTenantContext();
  if (!context) redirect("/entrar");
  if (!(await hasPermission(context, "team.view"))) notFound();
  const [canManagePermission, employeesEnabled] = await Promise.all([
    hasPermission(context, "team.manage"),
    hasModuleAccess(context.tenant.id, "employees"),
  ]);
  const canManage = canManagePermission && employeesEnabled;
  const query = await searchParams;
  const now = new Date();

  const [members, invitations] = await Promise.all([
    prisma.tenantMember.findMany({
      where: { tenantId: context.tenant.id },
      include: {
        user: { select: { id: true, name: true, email: true, createdAt: true } },
        roleDefinition: { include: { permissions: { include: { permission: { select: { code: true } } } } } },
        permissionOverrides: { include: { permission: { select: { code: true, name: true, module: true } } } },
      },
      orderBy: [{ role: "asc" }, { joinedAt: "asc" }],
    }),
    prisma.tenantInvitation.findMany({
      where: { tenantId: context.tenant.id, acceptedAt: null, expiresAt: { gt: now } },
      select: { id: true, email: true, role: true, expiresAt: true, createdAt: true },
      orderBy: { createdAt: "desc" },
    }),
  ]);

  const errorMessages: Record<string, string> = {
    "proprio-acesso": "Seu próprio acesso não pode ser alterado nesta tela.",
    "permissao-invalida": "A permissão selecionada não está disponível.",
    "decisao-invalida": "Escolha uma opção de acesso válida.",
    "membro-invalido": "Esse membro não pode ser alterado ou removido.",
  };

  return (
    <main className="min-h-screen bg-[#f4f6f2]">
      <header className="border-b border-slate-200/80 bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-5 py-4 sm:px-8 lg:px-10">
          <Link className="inline-flex items-center gap-2 text-sm font-semibold text-slate-600 hover:text-emerald-950" href="/painel"><ArrowLeft className="size-4" /> Voltar ao painel</Link>
          <span className="hidden text-sm font-medium text-slate-500 sm:block">{context.tenant.name}</span>
        </div>
      </header>

      <div className="mx-auto max-w-7xl px-5 py-9 sm:px-8 sm:py-12 lg:px-10">
        <div className="flex items-start gap-4">
          <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-emerald-950 text-[#c4f276]"><UsersRound className="size-5" /></span>
          <div><p className="text-sm font-medium text-emerald-800">Organização</p><h1 className="mt-1 text-3xl font-semibold tracking-[-0.045em] text-emerald-950">Equipe e acessos</h1><p className="mt-2 text-sm text-slate-600">Convide pessoas e ajuste o que cada uma pode consultar ou alterar.</p></div>
        </div>

        {query.salvo ? <Notice>Permissão atualizada.</Notice> : null}
        {query.removido ? <Notice>Membro removido da organização.</Notice> : null}
        {query.erro ? <ErrorNotice>{errorMessages[query.erro] ?? "Não foi possível concluir essa ação."}</ErrorNotice> : null}

        {!employeesEnabled ? (
          <div className="mt-7 flex flex-col justify-between gap-4 rounded-[1.5rem] border border-amber-200 bg-amber-50 p-5 sm:flex-row sm:items-center">
            <div><h2 className="text-sm font-semibold text-amber-950">O módulo Equipe está sem acesso ativo</h2><p className="mt-1 text-xs leading-5 text-amber-900/80">Os dados dos colaboradores foram preservados. Ative o teste ou consulte as opções disponíveis para continuar gerenciando acessos.</p></div>
            <Link className="inline-flex min-h-10 w-fit shrink-0 items-center justify-center rounded-full bg-amber-950 px-4 text-xs font-semibold text-white hover:bg-amber-900" href="/painel/modulos">Ver meus módulos</Link>
          </div>
        ) : null}

        {canManage ? (
          <section className="mt-8 rounded-[1.75rem] border border-slate-200 bg-white p-5 sm:p-7">
            <div className="mb-5 flex items-start gap-3">
              <span className="flex size-10 items-center justify-center rounded-xl bg-[#e9f4d7] text-emerald-950"><Shield className="size-4.5" /></span>
              <div><h2 className="text-lg font-semibold text-emerald-950">Convidar para a equipe</h2><p className="mt-1 text-sm text-slate-600">O link é válido por 7 dias e pode ser compartilhado com a pessoa convidada.</p></div>
            </div>
            <InviteForm />
          </section>
        ) : null}

        <section className="mt-6 rounded-[1.75rem] border border-slate-200 bg-white p-5 sm:p-7">
          <div className="flex items-center justify-between gap-4">
            <div><h2 className="text-lg font-semibold text-emerald-950">Pessoas na organização</h2><p className="mt-1 text-sm text-slate-600">{members.length} {members.length === 1 ? "pessoa vinculada" : "pessoas vinculadas"}</p></div>
          </div>
          <div className="mt-5 divide-y divide-slate-100">
            {members.map((member) => {
              const overrides = new Map(member.permissionOverrides.map((item) => [item.permission.code, item]));
              const inherited = new Set(member.roleDefinition?.permissions.map((item) => item.permission.code) ?? []);
              return (
                <article className="py-5 first:pt-0 last:pb-0" key={member.userId}>
                  <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2"><p className="truncate text-sm font-semibold text-slate-900">{member.user.name}</p><span className="rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-600">{roleLabels[member.role]}</span>{member.userId === context.user.id ? <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-800">Você</span> : null}</div>
                      <p className="mt-1 truncate text-xs text-slate-500">{member.user.email}</p>
                    </div>
                    {canManage && member.role !== "OWNER" && member.userId !== context.user.id ? (
                      <form action={removeMember}>
                        <input name="userId" type="hidden" value={member.userId} />
                        <button className="inline-flex items-center gap-2 rounded-full px-3 py-2 text-xs font-semibold text-slate-500 transition hover:bg-red-50 hover:text-red-700" type="submit"><UserRoundMinus className="size-4" /> Remover acesso</button>
                      </form>
                    ) : null}
                  </div>

                  {canManage && member.role !== "OWNER" ? (
                    <details className="mt-4 rounded-2xl border border-slate-200/80 bg-slate-50/60">
                      <summary className="flex cursor-pointer list-none items-center gap-2 px-4 py-3 text-xs font-semibold text-slate-700"><CircleHelp className="size-4 text-emerald-800" /> Permissões detalhadas</summary>
                      <div className="grid gap-2 border-t border-slate-200/80 p-3 sm:grid-cols-2 lg:grid-cols-3">
                        {permissionCatalog.map((permission) => {
                          const override = overrides.get(permission.code);
                          const effective = override ? override.allowed : member.role === "OWNER" || inherited.has(permission.code);
                          return (
                            <form action={updateMemberPermission} className="flex items-center justify-between gap-3 rounded-xl bg-white p-3" key={permission.code}>
                              <input name="userId" type="hidden" value={member.userId} />
                              <input name="permissionCode" type="hidden" value={permission.code} />
                              <span className="min-w-0"><span className="block truncate text-xs font-semibold text-slate-800">{permission.name}</span><span className="mt-0.5 block truncate text-[10px] text-slate-500">{permission.module}</span></span>
                              <select aria-label={`Acesso: ${permission.name}`} className="h-9 max-w-28 rounded-lg border border-slate-200 bg-white px-2 text-[11px] text-slate-700" defaultValue={override ? (override.allowed ? "allow" : "deny") : "inherit"} name="decision">
                                <option value="inherit">Padrão ({effective ? "sim" : "não"})</option><option value="allow">Permitir</option><option value="deny">Bloquear</option>
                              </select>
                              <button aria-label={`Salvar acesso: ${permission.name}`} className="flex size-8 shrink-0 items-center justify-center rounded-lg text-emerald-800 hover:bg-emerald-50" type="submit"><Check className="size-4" /></button>
                            </form>
                          );
                        })}
                      </div>
                    </details>
                  ) : null}
                </article>
              );
            })}
          </div>
        </section>

        {canManage ? (
          <section className="mt-6 rounded-[1.75rem] border border-slate-200 bg-white p-5 sm:p-7">
            <h2 className="text-lg font-semibold text-emerald-950">Convites pendentes</h2>
            {invitations.length ? (
              <div className="mt-4 divide-y divide-slate-100">
                {invitations.map((invitation) => <div className="flex flex-col justify-between gap-2 py-3 first:pt-0 sm:flex-row sm:items-center" key={invitation.id}><div><p className="text-sm font-medium text-slate-800">{invitation.email}</p><p className="mt-1 text-xs text-slate-500">{roleLabels[invitation.role]} · expira em {invitation.expiresAt.toLocaleDateString("pt-BR")}</p></div><span className="w-fit rounded-full bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-amber-800">Aguardando aceite</span></div>)}
              </div>
            ) : <p className="mt-3 text-sm text-slate-500">Nenhum convite pendente.</p>}
          </section>
        ) : null}
      </div>
    </main>
  );
}

function Notice({ children }: { children: React.ReactNode }) {
  return <p className="mt-5 rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{children}</p>;
}

function ErrorNotice({ children }: { children: React.ReactNode }) {
  return <p className="mt-5 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{children}</p>;
}
