import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { BadgeCheck, Clock3, Layers3, LockKeyhole, Sparkles } from "lucide-react";
import { TrialButton } from "@/components/modules/trial-button";
import { getTenantContext } from "@/lib/auth/session";
import { resolveModuleAccess } from "@/lib/monetization/access";
import { prisma } from "@/lib/prisma";

export const metadata: Metadata = { title: "Meus módulos" };

const statusCopy = {
  FREE: { label: "Gratuito", icon: BadgeCheck, tone: "bg-emerald-50 text-emerald-800" },
  TRIAL: { label: "Em teste", icon: Clock3, tone: "bg-sky-50 text-sky-800" },
  PLAN: { label: "Incluído no plano", icon: BadgeCheck, tone: "bg-emerald-50 text-emerald-800" },
  ACTIVE: { label: "Ativo", icon: BadgeCheck, tone: "bg-emerald-50 text-emerald-800" },
  EXPIRED: { label: "Expirado", icon: LockKeyhole, tone: "bg-amber-50 text-amber-800" },
  AVAILABLE: { label: "Disponível", icon: Sparkles, tone: "bg-slate-100 text-slate-700" },
  IN_DEVELOPMENT: { label: "Em desenvolvimento", icon: Layers3, tone: "bg-slate-100 text-slate-600" },
  DISABLED: { label: "Indisponível", icon: LockKeyhole, tone: "bg-slate-100 text-slate-600" },
} as const;

export default async function ModulesPage({ searchParams }: { searchParams: Promise<{ bloqueado?: string; modulo?: string; semPermissao?: string }> }) {
  const context = await getTenantContext();
  if (!context) redirect("/entrar");
  const query = await searchParams;
  const modules = await prisma.platformModule.findMany({ orderBy: { sortOrder: "asc" } });
  const moduleAccess = await Promise.all(modules.map((module) => resolveModuleAccess(context.tenant.id, module.code)));
  const cards = moduleAccess.filter((item) => item !== null);
  const selected = cards.find(({ module }) => module.code === (query.modulo ?? query.bloqueado));

  return (
    <main className="min-h-screen bg-[#f4f6f2]">
      <div className="mx-auto max-w-7xl px-5 py-9 sm:px-8 sm:py-12 lg:px-10">
        <div className="flex items-start gap-4"><span className="flex size-12 items-center justify-center rounded-2xl bg-emerald-950 text-[#c4f276]"><Layers3 className="size-5" /></span><div><p className="text-sm font-medium text-emerald-800">Acesso sob medida</p><h1 className="mt-1 text-3xl font-semibold tracking-[-0.045em] text-emerald-950">Meus módulos</h1><p className="mt-2 text-sm text-slate-600">Veja as ferramentas incluídas, ative testes ou consulte como liberar um módulo.</p></div></div>

        {selected ? <p className={`mt-5 rounded-xl px-4 py-3 text-sm ${query.semPermissao ? "bg-amber-50 text-amber-950" : "bg-slate-100 text-slate-700"}`}><span className="font-semibold">{selected.module.name}.</span> {query.semPermissao ? "Seu acesso de usuário ainda não está liberado. Peça ao proprietário da organização para ajustar suas permissões." : selected.detail}{selected.endsAt ? ` O acesso termina em ${selected.endsAt.toLocaleDateString("pt-BR")}.` : ""}</p> : null}

        <div className="mt-8 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {cards.map(({ module, status, allowed, endsAt, detail }) => {
            const copy = statusCopy[status];
            const StatusIcon = copy.icon;
            return (
              <article className="flex min-h-64 flex-col rounded-[1.5rem] border border-slate-200 bg-white p-5 sm:p-6" key={module.id}>
                <div className="flex items-start justify-between gap-3"><span className="flex size-11 items-center justify-center rounded-2xl bg-[#e9f4d7] text-emerald-950"><Layers3 className="size-5" /></span><span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1.5 text-[11px] font-semibold ${copy.tone}`}><StatusIcon className="size-3.5" />{copy.label}</span></div>
                <p className="mt-5 text-[11px] font-bold uppercase tracking-[0.13em] text-emerald-800">{module.category}</p>
                <h2 className="mt-1 text-lg font-semibold tracking-tight text-emerald-950">{module.name}</h2>
                <p className="mt-2 flex-1 text-sm leading-6 text-slate-600">{module.shortDescription}</p>
                <p className="mt-3 text-xs text-slate-500">{detail}{endsAt ? ` Até ${endsAt.toLocaleDateString("pt-BR")}.` : ""}</p>
                <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
                  <Price module={module} />
                  {!allowed && module.implementationReady && module.allowTrial && module.trialDays && context.role === "OWNER" ? <TrialButton code={module.code} days={module.trialDays} /> : null}
                  {!module.implementationReady ? <span className="text-xs font-medium text-slate-400">Disponível após implementação</span> : null}
                  {allowed && status === "TRIAL" && endsAt ? <span className="text-xs font-semibold text-sky-800">Teste ativo</span> : null}
                </div>
              </article>
            );
          })}
        </div>
        <p className="mt-6 rounded-2xl border border-slate-200 bg-white p-4 text-xs leading-5 text-slate-500">A contratação de módulos pagos será habilitada após a integração de pagamentos. Testes são ativados somente quando o proprietário solicitar; dados não são apagados ao expirarem.</p>
      </div>
    </main>
  );
}

function Price({ module }: { module: { monthlyPrice: { toString(): string } | null; annualPrice: { toString(): string } | null; isFree: boolean } }) {
  if (module.isFree) return <span className="text-xs font-semibold text-emerald-800">Gratuito permanente</span>;
  if (module.monthlyPrice) return <span className="text-sm font-semibold text-slate-800">R$ {Number(module.monthlyPrice.toString()).toFixed(2).replace(".", ",")}<span className="ml-1 text-xs font-normal text-slate-500">/ mês</span></span>;
  return <span className="text-xs text-slate-500">Preço a definir</span>;
}
