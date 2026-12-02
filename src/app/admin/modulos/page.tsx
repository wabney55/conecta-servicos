import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, BadgeCheck, Settings2, SlidersHorizontal } from "lucide-react";
import { ManualGrantForm } from "@/components/admin/manual-grant-form";
import { auditPlatformAdminAccess, requirePlatformAdmin } from "@/lib/admin/guard";
import { prisma } from "@/lib/prisma";
import { updateModuleConfiguration } from "./actions";

export const metadata: Metadata = { title: "Módulos da plataforma" };

const numericLimits: Record<string, { key: string; label: string; fallback: number }[]> = {
  profile: [
    { key: "categories", label: "Categorias de serviço", fallback: 5 },
    { key: "cities", label: "Cidades atendidas", fallback: 5 },
    { key: "photos", label: "Fotos no perfil", fallback: 10 },
  ],
  employees: [{ key: "employees", label: "Pessoas na equipe", fallback: 3 }],
};

function configuredLimit(limits: unknown, key: string, fallback: number) {
  if (typeof limits === "object" && limits !== null && !Array.isArray(limits)) {
    const value = (limits as Record<string, unknown>)[key];
    if (typeof value === "number" && Number.isInteger(value) && value >= 0) return String(value);
  }
  return String(fallback);
}

export default async function AdminModulesPage({ searchParams }: { searchParams: Promise<{ salvo?: string; erro?: string }> }) {
  const context = await requirePlatformAdmin();
  await auditPlatformAdminAccess(context.user.id, "PLATFORM_MODULE_MANAGER_VIEWED", "PlatformModule");
  const [modules, query] = await Promise.all([
    prisma.platformModule.findMany({ orderBy: { sortOrder: "asc" } }),
    searchParams,
  ]);
  const readyModules = modules.filter((module) => module.implementationReady && module.isActive).map(({ code, name }) => ({ code, name }));

  const moduleErrors: Record<string, string> = {
    limites: "Os limites precisam ser números inteiros iguais ou maiores que zero.",
    preco: "Confira os preços informados. Use valores iguais ou maiores que zero.",
    trial: "Informe quantos dias dura o teste gratuito (de 1 a 365).",
    modulo: "Não encontramos esse módulo. Atualize a página e tente novamente.",
  };

  return (
    <main className="min-h-screen bg-[#f4f6f2]">
      <header className="border-b border-slate-200/80 bg-white"><div className="mx-auto flex max-w-7xl items-center justify-between px-5 py-4 sm:px-8 lg:px-10"><Link className="inline-flex items-center gap-2 text-sm font-semibold text-slate-600 hover:text-emerald-950" href="/admin"><ArrowLeft className="size-4" /> Administração</Link><Link className="inline-flex items-center gap-2 text-sm font-semibold text-emerald-800 hover:underline" href="/admin/limites"><SlidersHorizontal className="size-4" />Limites por cliente</Link></div></header>
      <div className="mx-auto max-w-7xl px-5 py-9 sm:px-8 sm:py-12 lg:px-10">
        <div className="flex items-start gap-4"><span className="flex size-12 items-center justify-center rounded-2xl bg-emerald-950 text-[#c4f276]"><Settings2 className="size-5" /></span><div><p className="text-sm font-medium text-emerald-800">Central de produtos</p><h1 className="mt-1 text-3xl font-semibold tracking-[-0.045em] text-emerald-950">Módulos</h1><p className="mt-2 text-sm text-slate-600">Disponibilidade, preço, testes, limites e concessões manuais.</p></div></div>
        {query.salvo ? <p className="mt-5 rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-800">Configuração salva.</p> : null}
        {query.erro ? <p role="alert" className="mt-5 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{moduleErrors[query.erro] ?? "Não foi possível salvar. Confira os campos e tente novamente."}</p> : null}

        <section className="mt-8 rounded-[1.75rem] border border-slate-200 bg-white p-5 sm:p-7">
          <h2 className="text-lg font-semibold text-emerald-950">Catálogo técnico</h2><p className="mt-1 text-sm text-slate-600">Só módulos com implementação registrada podem ser liberados para uso ou teste.</p>
          <div className="mt-5 space-y-3">
            {modules.map((module) => (
              <details className="group rounded-2xl border border-slate-200" key={module.id}>
                <summary className="flex cursor-pointer list-none flex-col justify-between gap-3 px-4 py-4 sm:flex-row sm:items-center sm:px-5">
                  <div className="flex items-start gap-3"><span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-[#e9f4d7] text-emerald-950"><Settings2 className="size-4.5" /></span><div><h3 className="text-sm font-semibold text-emerald-950">{module.name}</h3><p className="mt-1 text-xs text-slate-500">{module.category} · {module.shortDescription}</p></div></div>
                  <div className="flex flex-wrap items-center gap-2 sm:justify-end"><span className={`rounded-full px-2.5 py-1 text-[10px] font-semibold ${module.implementationReady ? "bg-emerald-50 text-emerald-800" : "bg-slate-100 text-slate-600"}`}>{module.implementationReady ? <><BadgeCheck className="mr-1 inline size-3" />Implementado</> : "Em desenvolvimento"}</span><span className={`rounded-full px-2.5 py-1 text-[10px] font-semibold ${module.isActive ? "bg-sky-50 text-sky-800" : "bg-red-50 text-red-700"}`}>{module.isActive ? "Ativo" : "Inativo"}</span></div>
                </summary>
                <div className="border-t border-slate-100 px-4 py-5 sm:px-5">
                  <p className="mb-4 max-w-3xl text-sm leading-6 text-slate-600">{module.description}</p>
                  <form action={updateModuleConfiguration} className="space-y-5">
                    <input name="moduleId" type="hidden" value={module.id} />
                    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                      <ToggleField name="isActive" label="Módulo ativo" checked={module.isActive} />
                      <ToggleField name="availableForNewUsers" label="Disponível para novos acessos" checked={module.availableForNewUsers} disabled={!module.implementationReady} />
                      <ToggleField name="isFree" label="Gratuito permanente" checked={module.isFree} disabled={!module.implementationReady} />
                      <ToggleField name="allowTrial" label="Permitir teste grátis" checked={module.allowTrial} disabled={!module.implementationReady || module.isFree} />
                    </div>
                    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                      <NumberField name="trialDays" label="Duração do teste (dias)" value={module.trialDays?.toString() ?? ""} min={1} max={365} />
                      <NumberField name="monthlyPrice" label="Preço mensal (R$)" value={module.monthlyPrice?.toString() ?? ""} min={0} step="0.01" />
                      <NumberField name="annualPrice" label="Preço anual (R$)" value={module.annualPrice?.toString() ?? ""} min={0} step="0.01" />
                      <NumberField name="oneTimePrice" label="Compra única (R$)" value={module.oneTimePrice?.toString() ?? ""} min={0} step="0.01" />
                    </div>
                    {numericLimits[module.code] ? <fieldset className="rounded-xl border border-slate-200 p-4"><legend className="px-1 text-xs font-semibold text-slate-700">Limites padrão deste módulo</legend><div className="grid gap-3 sm:grid-cols-3">{numericLimits[module.code].map(({ key, label, fallback }) => <NumberField key={key} name={`limit_${key}`} label={label} value={configuredLimit(module.limits, key, fallback)} min={0} max={10000} />)}</div><p className="mt-3 text-[11px] text-slate-500">Este é o limite padrão usado quando o plano do cliente não define outro.</p></fieldset> : <input name="limits" type="hidden" value={JSON.stringify(module.limits ?? {})} />}
                    <button className="inline-flex min-h-10 items-center justify-center rounded-full bg-emerald-950 px-5 text-xs font-semibold text-white hover:bg-emerald-900" type="submit">Salvar configuração</button>
                  </form>
                </div>
              </details>
            ))}
          </div>
        </section>

        <section className="mt-6 rounded-[1.75rem] border border-slate-200 bg-white p-5 sm:p-7">
          <h2 className="text-lg font-semibold text-emerald-950">Conceder acesso manual</h2><p className="mt-1 text-sm text-slate-600">A concessão exige uma justificativa e fica registrada na auditoria.</p>
          <div className="mt-5"><ManualGrantForm defaultTenantSlug={context.tenant.slug} modules={readyModules} /></div>
        </section>
      </div>
    </main>
  );
}

function ToggleField({ name, label, checked, disabled = false }: { name: string; label: string; checked: boolean; disabled?: boolean }) {
  return <label className={`flex min-h-11 items-center gap-2.5 rounded-xl border border-slate-200 px-3 text-xs font-medium ${disabled ? "opacity-50" : ""}`}><input className="size-4 accent-emerald-900" defaultChecked={checked} disabled={disabled} name={name} type="checkbox" /><span>{label}</span></label>;
}

function NumberField({ name, label, value, min, max, step = "1" }: { name: string; label: string; value: string; min?: number; max?: number; step?: string }) {
  return <label className="block space-y-1.5 text-xs font-semibold text-slate-700"><span>{label}</span><input className="h-11 w-full rounded-xl border border-slate-200 px-3 text-sm font-normal outline-none focus:border-emerald-800" max={max} min={min} name={name} required step={step} type="number" defaultValue={value} /></label>;
}
