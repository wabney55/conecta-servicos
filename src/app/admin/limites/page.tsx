import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, BadgePlus, Building2, Clock3, RotateCcw, SlidersHorizontal } from "lucide-react";
import { auditPlatformAdminAccess, requirePlatformAdmin } from "@/lib/admin/guard";
import { prisma } from "@/lib/prisma";
import { grantExtraCategories, revokeExtraCategories } from "./actions";

export const metadata: Metadata = { title: "Limites por cliente" };

const fieldClass = "w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-emerald-700 focus:ring-2 focus:ring-emerald-700/10";

export default async function AdminTenantLimitsPage({ searchParams }: { searchParams: Promise<{ salvo?: string; revogado?: string; erro?: string; atual?: string }> }) {
  const context = await requirePlatformAdmin();
  await auditPlatformAdminAccess(context.user.id, "PLATFORM_TENANT_LIMITS_VIEWED", "TenantLimitOverride");
  const [tenants, overrides, query] = await Promise.all([
    prisma.tenant.findMany({
      orderBy: [{ status: "asc" }, { name: "asc" }],
      take: 500,
      select: { id: true, name: true, slug: true, status: true, currentPlan: { select: { name: true } }, providerProfile: { select: { displayName: true } } },
    }),
    prisma.tenantLimitOverride.findMany({
      where: { key: "categories" },
      orderBy: { createdAt: "desc" },
      take: 100,
      include: { tenant: { select: { name: true, slug: true } }, createdBy: { select: { name: true } } },
    }),
    searchParams,
  ]);

  const error = query.erro === "aumentar"
    ? `O novo total precisa ser maior que o limite atual de ${query.atual ?? ""} categorias.`
    : query.erro === "dados"
      ? "Escolha o cliente, informe um total entre 1 e 500 e explique o motivo."
      : query.erro === "cliente"
        ? "Não encontramos esse cliente. Atualize a página e tente de novo."
        : query.erro
          ? "Não foi possível concluir a alteração. Atualize a página e tente novamente."
          : null;

  return (
    <main className="min-h-screen bg-[#f4f6f2]">
      <header className="border-b border-slate-200/80 bg-white"><div className="mx-auto flex max-w-7xl items-center justify-between px-5 py-4 sm:px-8 lg:px-10"><Link className="inline-flex items-center gap-2 text-sm font-semibold text-slate-600 hover:text-emerald-950" href="/admin"><ArrowLeft className="size-4" /> Administração</Link><Link className="inline-flex items-center gap-2 text-sm font-semibold text-emerald-800 hover:underline" href="/admin/planos"><BadgePlus className="size-4" />Gerenciar planos</Link></div></header>
      <div className="mx-auto max-w-7xl px-5 py-9 sm:px-8 sm:py-12 lg:px-10">
        <div className="flex items-start gap-4"><span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-emerald-950 text-[#c4f276]"><SlidersHorizontal className="size-5" /></span><div><p className="text-sm font-medium text-emerald-800">Atendimento individual</p><h1 className="mt-1 text-3xl font-semibold tracking-[-0.045em] text-emerald-950">Limites por cliente</h1><p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">Quando um prestador precisar divulgar mais serviços, aumente o limite apenas para a organização dele. A mudança fica registrada e pode ser desfeita depois.</p></div></div>

        {query.salvo ? <p role="status" className="mt-5 rounded-xl border border-emerald-100 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">Novo limite de categorias liberado para esse cliente.</p> : null}
        {query.revogado ? <p role="status" className="mt-5 rounded-xl border border-emerald-100 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">A liberação foi removida. O cliente voltou ao limite do plano atual.</p> : null}
        {error ? <p role="alert" className="mt-5 rounded-xl border border-red-100 bg-red-50 px-4 py-3 text-sm text-red-800">{error}</p> : null}

        <section className="mt-8 grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
          <div className="rounded-[1.5rem] border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
            <span className="flex size-10 items-center justify-center rounded-xl bg-[#e9f4d7] text-emerald-950"><BadgePlus className="size-5" /></span>
            <h2 className="mt-4 text-lg font-semibold text-emerald-950">Liberar mais categorias</h2>
            <p className="mt-1 text-sm leading-6 text-slate-600">Escolha a organização e informe o novo total permitido. Exemplo: mudar de 5 para 8 categorias.</p>
            {tenants.length ? <form action={grantExtraCategories} className="mt-5 space-y-4">
              <label className="block space-y-1.5 text-xs font-semibold text-slate-700"><span>Cliente</span><select className={fieldClass} name="tenantId" required defaultValue=""><option disabled value="">Selecione a organização</option>{tenants.map((tenant) => <option key={tenant.id} value={tenant.id}>{tenant.providerProfile?.displayName ?? tenant.name} · {tenant.slug} · {tenant.currentPlan?.name ?? "Sem plano"}{tenant.status === "SUSPENDED" ? " (suspensa)" : ""}</option>)}</select></label>
              <label className="block space-y-1.5 text-xs font-semibold text-slate-700"><span>Novo total de categorias</span><input className={fieldClass} max={500} min={1} name="value" placeholder="Ex.: 8" required type="number" /><span className="block text-[11px] font-normal text-slate-500">Digite o total final, acima do limite atual do cliente. Máximo de 500.</span></label>
              <label className="block space-y-1.5 text-xs font-semibold text-slate-700"><span>Motivo da liberação</span><textarea className={`${fieldClass} min-h-24 resize-y`} maxLength={300} minLength={5} name="reason" placeholder="Ex.: solicitação aprovada pelo atendimento" required /></label>
              <button className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-emerald-950 px-5 text-sm font-semibold text-white transition hover:bg-emerald-900" type="submit"><BadgePlus className="size-4" />Liberar para este cliente</button>
            </form> : <p className="mt-5 rounded-xl bg-amber-50 p-4 text-sm text-amber-900">Ainda não há clientes cadastrados para selecionar.</p>}
            {tenants.length >= 500 ? <p className="mt-4 text-xs text-slate-500">A lista mostra as primeiras 500 organizações.</p> : null}
          </div>

          <div className="rounded-[1.5rem] border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
            <span className="flex size-10 items-center justify-center rounded-xl bg-slate-100 text-emerald-950"><Clock3 className="size-5" /></span>
            <h2 className="mt-4 text-lg font-semibold text-emerald-950">Últimas liberações</h2>
            <p className="mt-1 text-sm text-slate-600">Até 100 alterações recentes, incluindo as que já foram revogadas.</p>
            {overrides.length ? <div className="mt-5 space-y-3">
              {overrides.map((override) => <article className="rounded-2xl border border-slate-100 bg-slate-50 p-4" key={override.id}>
                <div className="flex flex-wrap items-start justify-between gap-3"><div><h3 className="text-sm font-semibold text-emerald-950">{override.tenant.name}</h3><p className="mt-0.5 text-xs text-slate-500">{override.tenant.slug} · liberado em {override.createdAt.toLocaleDateString("pt-BR")}</p></div><span className={`rounded-full px-2.5 py-1 text-[10px] font-semibold ${override.isActive ? "bg-emerald-100 text-emerald-900" : "bg-slate-200 text-slate-600"}`}>{override.isActive ? "Em vigor" : "Revogada"}</span></div>
                <p className="mt-3 text-sm font-semibold text-slate-800">Até {override.value} categorias</p>
                <p className="mt-1 text-sm leading-5 text-slate-600">{override.reason}</p>
                <p className="mt-2 text-[11px] text-slate-500">Concedido por {override.createdBy?.name ?? "administrador"}</p>
                {override.isActive ? <form action={revokeExtraCategories} className="mt-3"><input name="overrideId" type="hidden" value={override.id} /><button className="inline-flex min-h-9 items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:border-red-200 hover:text-red-800" type="submit"><RotateCcw className="size-3.5" />Revogar liberação</button></form> : null}
              </article>)}
            </div> : <div className="mt-5 rounded-2xl border border-dashed border-slate-300 p-6 text-center"><Building2 className="mx-auto size-6 text-slate-400" /><p className="mt-2 text-sm font-medium text-slate-700">Nenhuma liberação feita ainda</p><p className="mt-1 text-xs text-slate-500">As próximas liberações aparecerão aqui.</p></div>}
          </div>
        </section>
      </div>
    </main>
  );
}
