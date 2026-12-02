import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowRight, BadgeCheck, LockKeyhole } from "lucide-react";
import { TrialButton } from "@/components/modules/trial-button";
import { BusinessShell } from "@/components/business/business-shell";
import { getTenantContext } from "@/lib/auth/session";
import { resolveModuleAccess } from "@/lib/monetization/access";
import { hasPermission } from "@/lib/permissions/service";
import { prisma } from "@/lib/prisma";
import type { PermissionCode } from "@/modules/permissions/catalog";

export const metadata: Metadata = { title: "Ferramentas do negócio" };

const hrefByCode: Record<string, string> = {
  dashboard: "/painel", profile: "/painel/perfil", marketplace: "/profissionais", employees: "/painel/equipe", customers: "/painel/clientes", quotes: "/painel/orcamentos", "service-orders": "/painel/ordens", inventory: "/painel/estoque", finance: "/painel/financeiro", "cash-register": "/painel/caixa", schedule: "/painel/agenda", reports: "/painel/relatorios", documents: "/painel/documentos", marketing: "/painel/marketing", reviews: "/painel/avaliacoes",
};
const permissionByCode: Record<string, PermissionCode> = {
  dashboard: "dashboard.view", profile: "profile.view", marketplace: "profile.view", employees: "team.view", customers: "customers.view", quotes: "quotes.view", "service-orders": "service-orders.manage", inventory: "inventory.view", finance: "finance.view", "cash-register": "cash.view", schedule: "schedule.view", reports: "reports.view", documents: "documents.view", marketing: "marketing.view", reviews: "reviews.view",
};

export default async function BusinessHubPage({ searchParams }: { searchParams: Promise<{ modulo?: string; semPermissao?: string }> }) {
  const context = await getTenantContext();
  if (!context) redirect("/entrar");
  const query = await searchParams;
  const modules = await prisma.platformModule.findMany({ orderBy: { sortOrder: "asc" } });
  const cards = await Promise.all(modules.map(async (module) => {
    const permissionCode = permissionByCode[module.code] ?? "profile.view";
    const [access, permitted] = await Promise.all([
      resolveModuleAccess(context.tenant.id, module.code),
      hasPermission(context, permissionCode),
    ]);
    return { module, access, permitted };
  }));
  const selected = cards.find(({ module }) => module.code === query.modulo);

  return (
    <BusinessShell title="Ferramentas do negócio" description="Veja todas as ferramentas. As que não estão no seu plano continuam visíveis e mostram como liberar o acesso.">
      {selected ? <div className={`mb-6 rounded-2xl px-4 py-3 text-sm ${query.semPermissao ? "bg-amber-50 text-amber-950" : "bg-emerald-50 text-emerald-950"}`}><span className="font-semibold">{selected.module.name}.</span> {query.semPermissao ? "Seu usuário ainda não tem permissão. Peça ao proprietário da organização para liberar esse acesso." : selected.access?.allowed ? "Este módulo está liberado. Você pode abri-lo pelo menu lateral." : selected.access?.detail ?? "Consulte as opções de acesso."}<Link className="ml-1 font-semibold underline" href="/painel/modulos">Ver detalhes do acesso</Link></div> : null}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {cards.map(({ module, access, permitted }) => {
          const allowed = Boolean(access?.allowed && permitted);
          const state = !module.implementationReady ? "Em desenvolvimento" : !permitted ? "Peça acesso ao proprietário" : access?.allowed ? access.status === "TRIAL" ? "Em teste" : "Liberado" : access?.status === "EXPIRED" ? "Teste encerrado" : "Bloqueado pelo plano";
          const target = hrefByCode[module.code] ?? "/painel/modulos";
          const href = allowed ? target : `/painel/modulos?modulo=${encodeURIComponent(module.code)}${!permitted ? "&semPermissao=1" : ""}`;
          return <article className={`flex min-h-56 flex-col rounded-[1.5rem] border bg-white p-5 transition ${allowed ? "border-slate-200 hover:border-emerald-900/20 hover:shadow-md" : "border-slate-200/80"}`} key={module.id}>
            <div className="flex items-start justify-between gap-3"><span className={`flex size-10 items-center justify-center rounded-xl ${allowed ? "bg-[#e9f4d7] text-emerald-950" : "bg-slate-100 text-slate-500"}`}>{allowed ? <BadgeCheck className="size-5" /> : <LockKeyhole className="size-5" />}</span><span className={`rounded-full px-2.5 py-1 text-[10px] font-semibold ${allowed ? "bg-emerald-50 text-emerald-800" : "bg-slate-100 text-slate-600"}`}>{state}</span></div>
            <p className="mt-4 text-[10px] font-bold uppercase tracking-[0.14em] text-emerald-800">{module.category}</p>
            <h2 className="mt-1 text-base font-semibold text-emerald-950">{module.name}</h2>
            <p className="mt-1 flex-1 text-sm leading-5 text-slate-600">{module.shortDescription}</p>
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3">
              {module.isFree ? <span className="text-xs font-medium text-emerald-800">Gratuito</span> : module.monthlyPrice ? <span className="text-xs font-semibold text-slate-700">R$ {Number(module.monthlyPrice.toString()).toFixed(2).replace(".", ",")} / mês</span> : <span className="text-xs text-slate-500">Consulte opções</span>}
              {allowed ? <Link className="inline-flex min-h-9 items-center gap-1.5 rounded-full bg-emerald-950 px-4 text-xs font-semibold text-white hover:bg-emerald-900" href={target}>Abrir <ArrowRight className="size-3.5" /></Link> : module.implementationReady && module.allowTrial && module.trialDays && context.role === "OWNER" ? <TrialButton code={module.code} days={module.trialDays} /> : <Link className="inline-flex min-h-9 items-center rounded-full border border-slate-200 px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50" href={href}>Ver acesso</Link>}
            </div>
          </article>;
        })}
      </div>
    </BusinessShell>
  );
}
