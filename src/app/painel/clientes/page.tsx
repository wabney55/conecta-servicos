import type { Metadata } from "next";
import { BusinessCard, BusinessInput, BusinessShell } from "@/components/business/business-shell";
import { Button } from "@/components/ui/button";
import { requireBusinessAccess } from "@/lib/tenant/business-access";
import { prisma } from "@/lib/prisma";
import { createCustomer, setCustomerArchived, updateCustomer } from "./actions";

export const metadata: Metadata = { title: "Clientes" };

export default async function CustomersPage({ searchParams }: { searchParams: Promise<{ q?: string; archived?: string; erro?: string; salvo?: string }> }) {
  const context = await requireBusinessAccess("customers", "customers.view");
  const query = await searchParams;
  const search = query.q?.trim() ?? "";
  const archived = query.archived === "1";
  const customers = await prisma.customer.findMany({
    where: {
      tenantId: context.tenant.id,
      isArchived: archived,
      ...(search ? { OR: [
        { name: { contains: search, mode: "insensitive" as const } },
        { email: { contains: search, mode: "insensitive" as const } },
        { phone: { contains: search } },
        { document: { contains: search } },
      ] } : {}),
    },
    orderBy: { name: "asc" },
  });

  return (
    <BusinessShell title="Clientes" description="Mantenha contatos e dados de atendimento da sua organização.">
      {query.salvo ? <Notice>Alterações salvas.</Notice> : null}
      {query.erro ? <Notice tone="error">Confira os campos. O documento pode já estar cadastrado.</Notice> : null}
      <div className="grid gap-5 lg:grid-cols-[0.8fr_1.2fr]">
        <div className="space-y-5">
          <BusinessCard title="Cadastrar cliente">
            <form action={createCustomer} className="space-y-3">
              <BusinessInput label="Nome completo" name="name" required />
              <div className="grid gap-3 sm:grid-cols-2"><BusinessInput label="CPF/CNPJ" name="document" /><BusinessInput label="Telefone" name="phone" /></div>
              <div className="grid gap-3 sm:grid-cols-2"><BusinessInput label="WhatsApp" name="whatsapp" /><BusinessInput label="E-mail" name="email" type="email" /></div>
              <div className="grid gap-3 sm:grid-cols-2"><BusinessInput label="Endereço" name="address" /><BusinessInput label="Cidade" name="city" /></div>
              <label className="block space-y-1.5 text-sm font-medium text-slate-700"><span>Observações</span><textarea className="min-h-24 w-full rounded-xl border border-slate-200 p-3 text-sm" name="notes" /></label>
              <Button type="submit">Salvar cliente</Button>
            </form>
          </BusinessCard>
        </div>
        <div className="space-y-4">
          <BusinessCard title={archived ? "Clientes arquivados" : "Clientes cadastrados"}>
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <form action="/painel/clientes" className="flex min-w-0 flex-1 gap-2"><input className="h-11 min-w-0 flex-1 rounded-xl border border-slate-200 px-3 text-sm" defaultValue={search} name="q" placeholder="Buscar por nome, e-mail, telefone..." /><input name="archived" type="hidden" value={archived ? "1" : "0"} /><Button size="small" variant="secondary" type="submit">Buscar</Button></form>
              <a className="text-xs font-semibold text-emerald-800 hover:underline" href={`/painel/clientes?archived=${archived ? "0" : "1"}`}>{archived ? "Ver ativos" : "Ver arquivados"}</a>
            </div>
            <div className="space-y-3">
              {customers.length ? customers.map((customer) => (
                <details className="rounded-xl border border-slate-200 p-4" key={customer.id}>
                  <summary className="cursor-pointer list-none"><span className="block font-semibold text-slate-900">{customer.name}</span><span className="mt-1 block text-xs text-slate-500">{customer.email ?? customer.phone ?? customer.whatsapp ?? "Sem contato cadastrado"}{customer.city ? ` · ${customer.city}` : ""}</span></summary>
                  <form action={updateCustomer} className="mt-4 grid gap-3 sm:grid-cols-2">
                    <input name="id" type="hidden" value={customer.id} />
                    <BusinessInput defaultValue={customer.name} label="Nome" name="name" required />
                    <BusinessInput defaultValue={customer.document ?? ""} label="CPF/CNPJ" name="document" />
                    <BusinessInput defaultValue={customer.phone ?? ""} label="Telefone" name="phone" />
                    <BusinessInput defaultValue={customer.whatsapp ?? ""} label="WhatsApp" name="whatsapp" />
                    <BusinessInput defaultValue={customer.email ?? ""} label="E-mail" name="email" type="email" />
                    <BusinessInput defaultValue={customer.address ?? ""} label="Endereço" name="address" />
                    <BusinessInput defaultValue={customer.city ?? ""} label="Cidade" name="city" />
                    <label className="block space-y-1.5 text-sm font-medium text-slate-700 sm:col-span-2"><span>Observações</span><textarea className="min-h-20 w-full rounded-xl border border-slate-200 p-3 text-sm" defaultValue={customer.notes} name="notes" /></label>
                    <div className="flex flex-wrap gap-2 sm:col-span-2"><Button size="small" type="submit">Salvar alterações</Button></div>
                  </form>
                  <form action={setCustomerArchived} className="mt-3"><input name="id" type="hidden" value={customer.id} /><input name="isArchived" type="hidden" value={String(!customer.isArchived)} /><Button size="small" variant="secondary" type="submit">{customer.isArchived ? "Reativar cliente" : "Arquivar cliente"}</Button></form>
                </details>
              )) : <p className="rounded-xl bg-slate-50 p-4 text-sm text-slate-500">Nenhum cliente encontrado nesta lista.</p>}
            </div>
          </BusinessCard>
        </div>
      </div>
    </BusinessShell>
  );
}

function Notice({ children, tone = "ok" }: { children: React.ReactNode; tone?: "ok" | "error" }) {
  return <p className={`mb-4 rounded-xl px-4 py-3 text-sm ${tone === "error" ? "bg-red-50 text-red-800" : "bg-emerald-50 text-emerald-800"}`}>{children}</p>;
}
