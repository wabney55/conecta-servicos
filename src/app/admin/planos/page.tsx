import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, BadgeCheck, ChevronDown, SlidersHorizontal } from "lucide-react";
import { PlanForm } from "@/components/admin/plan-form";
import { auditPlatformAdminAccess, requirePlatformAdmin } from "@/lib/admin/guard";
import { prisma } from "@/lib/prisma";
import { createPlan, updatePlan } from "./actions";

export const metadata: Metadata = { title: "Planos" };

const planErrors: Record<string, string> = {
  dados: "Confira os campos. Nome e identificador são obrigatórios; preços, limites e quantidades precisam ser válidos.",
  modulos: "Um dos módulos selecionados deixou de estar disponível. Atualize a página e tente de novo.",
  slug: "Este identificador já está sendo usado por outro plano. Escolha outro.",
  "nao-encontrado": "Não encontramos esse plano para atualizar. Atualize a página e tente novamente.",
  salvar: "Não foi possível salvar agora. Confira se o sistema e o banco de dados estão iniciados e tente novamente.",
};

export default async function AdminPlansPage({ searchParams }: { searchParams: Promise<{ salvo?: string; erro?: string }> }) {
  const context = await requirePlatformAdmin();
  await auditPlatformAdminAccess(context.user.id, "PLATFORM_PLAN_MANAGER_VIEWED", "Plan");
  const [plans, modules, query] = await Promise.all([
    prisma.plan.findMany({ include: { modules: { select: { moduleId: true } }, limits: { select: { key: true, value: true } } }, orderBy: [{ isDefault: "desc" }, { name: "asc" }] }),
    prisma.platformModule.findMany({ where: { isActive: true, implementationReady: true }, orderBy: { sortOrder: "asc" }, select: { id: true, name: true, category: true } }),
    searchParams,
  ]);

  return (
    <main className="min-h-screen bg-[#f4f6f2]">
      <header className="border-b border-slate-200/80 bg-white"><div className="mx-auto flex max-w-7xl items-center justify-between px-5 py-4 sm:px-8 lg:px-10"><Link className="inline-flex items-center gap-2 text-sm font-semibold text-slate-600 hover:text-emerald-950" href="/admin"><ArrowLeft className="size-4" /> Administração</Link><Link className="inline-flex items-center gap-2 text-sm font-semibold text-emerald-800 hover:underline" href="/admin/limites"><SlidersHorizontal className="size-4" />Ajustar um cliente</Link></div></header>
      <div className="mx-auto max-w-7xl px-5 py-9 sm:px-8 sm:py-12 lg:px-10">
        <div className="flex items-start gap-4"><span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-emerald-950 text-[#c4f276]"><BadgeCheck className="size-5" /></span><div><p className="text-sm font-medium text-emerald-800">Configuração comercial</p><h1 className="mt-1 text-3xl font-semibold tracking-[-0.045em] text-emerald-950">Planos</h1><p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">Organize preços, ferramentas e limites para seus clientes. Para liberar mais categorias a uma única pessoa, use “Ajustar um cliente”.</p></div></div>
        {query.salvo ? <p role="status" className="mt-5 rounded-xl border border-emerald-100 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">Plano salvo com sucesso.</p> : null}
        {query.erro ? <p role="alert" className="mt-5 rounded-xl border border-red-100 bg-red-50 px-4 py-3 text-sm text-red-800">{planErrors[query.erro] ?? "Não foi possível concluir a alteração. Revise os dados e tente novamente."}</p> : null}

        <section className="mt-8 rounded-[1.5rem] border border-slate-200 bg-white shadow-sm">
          <details>
            <summary className="flex cursor-pointer list-none items-center justify-between gap-4 px-5 py-5 sm:px-7"><span className="flex items-center gap-3"><span className="flex size-10 items-center justify-center rounded-xl bg-[#e9f4d7] text-emerald-950"><BadgeCheck className="size-5" /></span><span><span className="block text-base font-semibold text-emerald-950">Criar um plano</span><span className="mt-0.5 block text-xs text-slate-500">Defina o preço, os limites e as ferramentas oferecidas.</span></span></span><ChevronDown className="size-5 shrink-0 text-slate-500" /></summary>
            <div className="border-t border-slate-100 px-5 py-6 sm:px-7"><PlanForm action={createPlan} modules={modules} /></div>
          </details>
        </section>

        <section className="mt-8">
          <div className="mb-4 flex items-end justify-between gap-4"><div><h2 className="text-xl font-semibold text-emerald-950">Planos cadastrados</h2><p className="mt-1 text-sm text-slate-600">{plans.length} {plans.length === 1 ? "plano configurado" : "planos configurados"}</p></div><Link className="hidden items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-emerald-900 hover:bg-slate-50 sm:inline-flex" href="/admin/modulos"><SlidersHorizontal className="size-4" />Configurar módulos</Link></div>
          {plans.length ? <div className="space-y-3">
            {plans.map((plan) => <details className="group rounded-2xl border border-slate-200 bg-white shadow-sm" key={plan.id}>
              <summary className="flex cursor-pointer list-none flex-col justify-between gap-3 px-5 py-4 sm:flex-row sm:items-center sm:px-6"><span><span className="flex flex-wrap items-center gap-2 text-sm font-semibold text-emerald-950">{plan.name}{plan.isDefault ? <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-[10px] text-emerald-800">Padrão</span> : null}<span className={`rounded-full px-2.5 py-1 text-[10px] ${plan.isActive ? "bg-sky-50 text-sky-800" : "bg-slate-100 text-slate-600"}`}>{plan.isActive ? "Ativo" : "Pausado"}</span></span><span className="mt-1.5 block text-xs text-slate-500">{plan.modules.length} ferramentas · {plan.userLimit} usuários · {plan.monthlyPrice ? `R$ ${Number(plan.monthlyPrice).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}/mês` : "Sem preço mensal"}</span></span><span className="flex items-center gap-2 text-xs font-semibold text-emerald-800">Editar plano<ChevronDown className="size-4 transition group-open:rotate-180" /></span></summary>
              <div className="border-t border-slate-100 px-5 py-6 sm:px-6"><PlanForm action={updatePlan} modules={modules} plan={plan} /></div>
            </details>)}
          </div> : <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center"><p className="text-base font-semibold text-emerald-950">Nenhum plano configurado ainda</p><p className="mt-1 text-sm text-slate-600">Abra “Criar um plano” para cadastrar sua primeira opção.</p></div>}
        </section>
      </div>
    </main>
  );
}
