import type { Metadata } from "next";
import { BusinessCard, BusinessInput, BusinessSelect, BusinessShell } from "@/components/business/business-shell";
import { Button } from "@/components/ui/button";
import { hasModuleAccess } from "@/lib/monetization/access";
import { requireBusinessAccess } from "@/lib/tenant/business-access";
import { prisma } from "@/lib/prisma";
import { createServiceOrder, updateServiceOrderStatus } from "./actions";

export const metadata: Metadata = { title: "Ordens de serviço" };

const orderLabels = { OPEN: "Aberta", WAITING_EXECUTION: "Aguardando execução", IN_PROGRESS: "Em andamento", WAITING_MATERIAL: "Aguardando material", COMPLETED: "Concluída", CANCELLED: "Cancelada" } as const;

export default async function ServiceOrdersPage({ searchParams }: { searchParams: Promise<{ erro?: string; salvo?: string }> }) {
  const context = await requireBusinessAccess("service-orders", "service-orders.manage");
  const query = await searchParams;
  const [customers, orders, canRequestReviews] = await Promise.all([
    prisma.customer.findMany({ where: { tenantId: context.tenant.id, isArchived: false }, select: { id: true, name: true }, orderBy: { name: "asc" } }),
    prisma.serviceOrder.findMany({ where: { tenantId: context.tenant.id }, include: { customer: { select: { name: true } }, items: true, quote: { select: { number: true } }, review: { select: { isPublished: true } } }, orderBy: { createdAt: "desc" }, take: 50 }),
    hasModuleAccess(context.tenant.id, "reviews"),
  ]);

  return (
    <BusinessShell title="Ordens de serviço" description="Acompanhe os trabalhos aprovados, responsáveis, prazos e materiais utilizados.">
      {query.salvo ? <Notice>Ordem atualizada.</Notice> : null}{query.erro ? <Notice tone="error">Não foi possível salvar. Confira os dados e o status escolhido.</Notice> : null}
      <div className="grid gap-5 lg:grid-cols-[0.8fr_1.2fr]">
        <BusinessCard title="Abrir ordem de serviço">
          {customers.length ? <form action={createServiceOrder} className="space-y-3">
            <BusinessSelect label="Cliente" name="customerId" required><option value="">Selecione</option>{customers.map((customer) => <option key={customer.id} value={customer.id}>{customer.name}</option>)}</BusinessSelect>
            <label className="block space-y-1.5 text-sm font-medium text-slate-700"><span>Serviço</span><textarea className="min-h-20 w-full rounded-xl border border-slate-200 p-3 text-sm" maxLength={2000} name="description" required /></label>
            <BusinessInput label="Prazo" name="dueAt" type="date" />
            <label className="block space-y-1.5 text-sm font-medium text-slate-700"><span>Observações</span><textarea className="min-h-20 w-full rounded-xl border border-slate-200 p-3 text-sm" maxLength={3000} name="notes" /></label>
            <Button type="submit">Criar ordem</Button>
          </form> : <p className="text-sm text-slate-600">Cadastre um cliente antes de abrir uma ordem.</p>}
        </BusinessCard>
        <div className="space-y-4">
          {orders.length ? orders.map((order) => (
            <BusinessCard key={order.id} title={`Ordem #${order.number} · ${order.customer.name}`}>
              <p className="text-sm text-slate-700">{order.description || "Serviço"}</p>
              <p className="mt-1 text-xs text-slate-500">{orderStatusLabel(order.status)}{order.dueAt ? ` · prazo ${order.dueAt.toLocaleDateString("pt-BR")}` : ""}{order.quote ? ` · orçamento #${order.quote.number}` : ""}</p>
              {order.items.length ? <ul className="mt-3 space-y-1 text-xs text-slate-600">{order.items.map((item) => <li key={item.id}>{item.quantity.toString()} × {item.name} · {formatMoney(item.total.toString())}</li>)}</ul> : null}
              {order.total.toNumber() > 0 ? <p className="mt-2 font-semibold text-emerald-950">Total {formatMoney(order.total.toString())}</p> : null}
              <div className="mt-4 flex flex-wrap gap-2 border-t border-slate-100 pt-3">
                {nextStatuses[order.status].map((status) => <form action={updateServiceOrderStatus} key={status}><input name="id" type="hidden" value={order.id} /><input name="status" type="hidden" value={status} /><Button size="small" type="submit">{actionLabels[status]}</Button></form>)}
                {canRequestReviews && order.status === "COMPLETED" && order.reviewToken && !order.review ? <a className="inline-flex min-h-9 items-center rounded-full border border-emerald-900/15 bg-emerald-50 px-4 text-xs font-semibold text-emerald-900 hover:bg-emerald-100" href={`https://wa.me/?text=${encodeURIComponent(`Olá, ${order.customer.name}! Se puder, avalie o atendimento: ${new URL(`/avaliar/${order.reviewToken}`, process.env.APP_BASE_URL ?? "http://localhost:3000").toString()}`)}`} rel="noreferrer" target="_blank">Pedir avaliação pelo WhatsApp</a> : null}
                {canRequestReviews && order.review ? <span className="inline-flex min-h-9 items-center rounded-full bg-slate-100 px-4 text-xs font-medium text-slate-600">Avaliação recebida{order.review.isPublished ? " e publicada" : " · aguardando revisão"}</span> : null}
              </div>
            </BusinessCard>
          )) : <BusinessCard title="Ordens"><p className="text-sm text-slate-500">Nenhuma ordem de serviço registrada.</p></BusinessCard>}
        </div>
      </div>
    </BusinessShell>
  );
}

const nextStatuses: Record<keyof typeof orderLabels, (keyof typeof actionLabels)[]> = {
  OPEN: ["WAITING_EXECUTION", "IN_PROGRESS", "CANCELLED"],
  WAITING_EXECUTION: ["IN_PROGRESS", "WAITING_MATERIAL", "CANCELLED"],
  IN_PROGRESS: ["WAITING_MATERIAL", "COMPLETED", "CANCELLED"],
  WAITING_MATERIAL: ["IN_PROGRESS", "CANCELLED"],
  COMPLETED: [], CANCELLED: [],
};
const actionLabels = { WAITING_EXECUTION: "Aguardar execução", IN_PROGRESS: "Iniciar", WAITING_MATERIAL: "Aguardar material", COMPLETED: "Concluir", CANCELLED: "Cancelar" } as const;
function orderStatusLabel(status: keyof typeof orderLabels) { return orderLabels[status]; }
function formatMoney(value: string) { return Number(value).toLocaleString("pt-BR", { style: "currency", currency: "BRL" }); }
function Notice({ children, tone = "ok" }: { children: React.ReactNode; tone?: "ok" | "error" }) { return <p className={`mb-4 rounded-xl px-4 py-3 text-sm ${tone === "error" ? "bg-red-50 text-red-800" : "bg-emerald-50 text-emerald-800"}`}>{children}</p>; }
