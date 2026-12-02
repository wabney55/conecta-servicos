import type { FormHTMLAttributes, ReactNode } from "react";
import { Save } from "lucide-react";

type FormAction = NonNullable<FormHTMLAttributes<HTMLFormElement>["action"]>;
type LimitKey = "categories" | "cities" | "photos" | "employees";
type PlanData = {
  id: string;
  name: string;
  slug: string;
  description: string;
  monthlyPrice: { toString(): string } | null;
  annualPrice: { toString(): string } | null;
  isActive: boolean;
  isDefault: boolean;
  userLimit: number;
  trialDays: number | null;
  modules: { moduleId: string }[];
  limits: { key: string; value: number }[];
};

const limitFields: { key: LimitKey; label: string; detail: string; fallback: number }[] = [
  { key: "categories", label: "Categorias de serviço", detail: "Serviços que o prestador pode divulgar", fallback: 5 },
  { key: "cities", label: "Cidades atendidas", detail: "Locais onde pode receber clientes", fallback: 5 },
  { key: "photos", label: "Fotos no perfil", detail: "Imagens de perfil e trabalhos", fallback: 10 },
  { key: "employees", label: "Pessoas na equipe", detail: "Usuários da organização", fallback: 0 },
];

const inputClass = "w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-normal text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-emerald-700 focus:ring-2 focus:ring-emerald-700/10";

export function PlanForm({
  action,
  modules,
  plan,
}: {
  action: FormAction;
  modules: { id: string; name: string; category: string }[];
  plan?: PlanData;
}) {
  const savedLimits = new Map((plan?.limits ?? []).map((limit) => [limit.key, limit.value]));
  const selectedModules = new Set(plan?.modules.map((item) => item.moduleId) ?? []);

  return (
    <form action={action} className="space-y-6">
      {plan ? <input name="planId" type="hidden" value={plan.id} /> : null}

      <section>
        <h3 className="text-sm font-semibold text-emerald-950">Informações do plano</h3>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <Field label="Nome do plano"><input className={inputClass} maxLength={80} minLength={2} name="name" placeholder="Ex.: Profissional" required defaultValue={plan?.name ?? ""} /></Field>
          <Field label="Identificador"><input className={inputClass} maxLength={100} name="slug" pattern="[a-z0-9]+(-[a-z0-9]+)*" placeholder="exemplo: profissional" required defaultValue={plan?.slug ?? ""} /><span className="block text-[11px] font-normal text-slate-500">Use letras minúsculas, números e hífens. Não pode repetir outro plano.</span></Field>
          <Field label="Preço mensal (R$)"><input className={inputClass} min={0} name="monthlyPrice" placeholder="Deixe em branco se não cobrar" step="0.01" type="number" defaultValue={plan?.monthlyPrice?.toString() ?? ""} /></Field>
          <Field label="Preço anual (R$)"><input className={inputClass} min={0} name="annualPrice" placeholder="Deixe em branco se não cobrar" step="0.01" type="number" defaultValue={plan?.annualPrice?.toString() ?? ""} /></Field>
          <Field label="Usuários permitidos"><input className={inputClass} min={1} max={10000} name="userLimit" required type="number" defaultValue={plan?.userLimit ?? 1} /></Field>
          <Field label="Período de teste (dias)"><input className={inputClass} min={1} max={365} name="trialDays" placeholder="Opcional" type="number" defaultValue={plan?.trialDays?.toString() ?? ""} /></Field>
        </div>
        <div className="mt-3"><Field label="Descrição"><textarea className={`${inputClass} min-h-20 resize-y`} maxLength={500} name="description" placeholder="Explique o que este plano oferece" defaultValue={plan?.description ?? ""} /></Field></div>
      </section>

      <fieldset className="rounded-2xl border border-slate-200 p-4 sm:p-5">
        <legend className="px-1 text-sm font-semibold text-emerald-950">O que o cliente pode fazer</legend>
        <p className="-mt-1 mb-4 text-xs leading-5 text-slate-500">Esses limites valem para todos os clientes deste plano. Você pode ajustar um cliente individualmente em “Limites por cliente”.</p>
        <div className="grid gap-3 sm:grid-cols-2">
          {limitFields.map(({ key, label, detail, fallback }) => <Field key={key} label={label}><input className={inputClass} min={0} max={10000} name={`limit_${key}`} required type="number" defaultValue={savedLimits.get(key) ?? fallback} /><span className="block text-[11px] font-normal text-slate-500">{detail}</span></Field>)}
        </div>
      </fieldset>

      <fieldset className="rounded-2xl border border-slate-200 p-4 sm:p-5">
        <legend className="px-1 text-sm font-semibold text-emerald-950">Ferramentas incluídas</legend>
        <p className="-mt-1 mb-4 text-xs leading-5 text-slate-500">Marque os módulos que estarão liberados para quem contratar este plano.</p>
        {modules.length ? <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {modules.map((module) => <label className="flex min-h-12 items-center gap-2.5 rounded-xl bg-slate-50 px-3 py-2.5 text-sm text-slate-700" key={module.id}><input className="size-4 accent-emerald-900" defaultChecked={selectedModules.has(module.id)} name="moduleIds" type="checkbox" value={module.id} /><span>{module.name}</span><span className="ml-auto text-[10px] text-slate-400">{module.category}</span></label>)}
        </div> : <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">Ainda não há módulos disponíveis para planos. Ative módulos implementados na seção “Módulos”.</p>}
      </fieldset>

      <div className="flex flex-wrap gap-x-6 gap-y-3 rounded-2xl bg-slate-50 p-4">
        <Toggle name="isActive" label="Plano ativo e disponível para contratação" checked={plan?.isActive ?? true} />
        <Toggle name="isDefault" label="Plano padrão para novos cadastros" checked={plan?.isDefault ?? false} />
      </div>
      <button className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-emerald-950 px-5 text-sm font-semibold text-white transition hover:bg-emerald-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-800" type="submit"><Save className="size-4" />{plan ? "Salvar alterações" : "Criar plano"}</button>
    </form>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return <label className="block space-y-1.5 text-xs font-semibold text-slate-700"><span>{label}</span>{children}</label>;
}

function Toggle({ name, label, checked }: { name: string; label: string; checked: boolean }) {
  return <label className="flex items-center gap-2 text-sm font-medium text-slate-700"><input className="size-4 accent-emerald-900" defaultChecked={checked} name={name} type="checkbox" />{label}</label>;
}
