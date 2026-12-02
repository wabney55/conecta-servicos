import type { Metadata } from "next";
import Link from "next/link";
import { BusinessCard, BusinessShell } from "@/components/business/business-shell";
import { QuoteBuilder, type QuoteDraft } from "@/components/business/quote-builder";
import { Button } from "@/components/ui/button";
import { requireBusinessAccess } from "@/lib/tenant/business-access";
import { prisma } from "@/lib/prisma";
import { convertQuoteToOrder, createQuote, duplicateQuote, updateQuote, updateQuoteStatus } from "./actions";

export const metadata: Metadata = { title: "Orçamentos" };

const quoteStatusLabels = {
  DRAFT: "Rascunho", SENT: "Enviado", AWAITING_APPROVAL: "Aguardando aprovação", APPROVED: "Aprovado",
  REJECTED: "Recusado", EXPIRED: "Expirado", CANCELLED: "Cancelado",
} as const;

export default async function QuotesPage({ searchParams }: { searchParams: Promise<{ editar?: string; erro?: string; salvo?: string }> }) {
  const context = await requireBusinessAccess("quotes", "quotes.view");
  const query = await searchParams;
  const [quotes, customers, canCreate, canConvert] = await Promise.all([
    prisma.quote.findMany({ where: { tenantId: context.tenant.id }, include: { customer: { select: { name: true, phone: true, whatsapp: true } }, items: true, serviceOrder: { select: { id: true, number: true } } }, orderBy: { createdAt: "desc" }, take: 50 }),
    prisma.customer.findMany({ where: { tenantId: context.tenant.id, isArchived: false }, select: { id: true, name: true }, orderBy: { name: "asc" } }),
    import("@/lib/permissions/service").then(({ hasPermission }) => hasPermission(context, "quotes.create")),
    import("@/lib/permissions/service").then(({ hasPermission }) => hasPermission(context, "service-orders.manage")),
  ]);
  const editing = query.editar ? await prisma.quote.findFirst({ where: { id: query.editar, tenantId: context.tenant.id, status: "DRAFT" }, include: { items: true } }) : null;
  const initial: QuoteDraft | undefined = editing ? {
    id: editing.id,
    customerId: editing.customerId,
    description: editing.description,
    laborCost: editing.laborCost.toString(),
    discount: editing.discount.toString(),
    validUntil: editing.validUntil?.toISOString().slice(0, 10) ?? "",
    paymentTerms: editing.paymentTerms,
    notes: editing.notes,
    executionDeadline: editing.executionDeadline,
    items: editing.items.map((item) => ({ name: item.name, quantity: item.quantity.toString(), unitPrice: item.unitPrice.toString() })),
  } : undefined;

  return (
    <BusinessShell title="Orçamentos" description="Prepare propostas, acompanhe aprovações e converta trabalhos aprovados em ordens de serviço.">
      {query.salvo ? <Notice>Orçamento salvo.</Notice> : null}
      {query.erro ? <Notice tone="error">Não foi possível concluir a operação. Confira o cliente, a validade e o status do orçamento.</Notice> : null}
      {canCreate ? <div className="mb-6"><BusinessCard title={editing ? `Editar orçamento #${editing.number}` : "Novo orçamento"}>
        {customers.length ? <QuoteBuilder action={editing ? updateQuote : createQuote} customers={customers} initial={initial} /> : <p className="text-sm text-slate-600">Cadastre um cliente antes de criar um orçamento. <Link className="font-semibold text-emerald-800 hover:underline" href="/painel/clientes">Abrir clientes</Link></p>}
      </BusinessCard></div> : null}
      <div className="space-y-4">
        {quotes.length ? quotes.map((quote) => {
          const phone = (quote.customer.whatsapp || quote.customer.phone || "").replace(/\D/g, "");
          const shareText = encodeURIComponent(`Olá, ${quote.customer.name}! Segue o orçamento #${quote.number} no valor de ${formatMoney(quote.total.toString())}.`);
          return (
            <BusinessCard key={quote.id} title={`Orçamento #${quote.number} · ${quote.customer.name}`}>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div><p className="text-sm text-slate-600">{quote.description || `${quote.items.length} item(ns)`}</p><p className="mt-1 text-xl font-semibold text-emerald-950">{formatMoney(quote.total.toString())}</p><p className="mt-1 text-xs text-slate-500">{quoteStatusLabels[quote.status]}{quote.validUntil ? ` · válido até ${quote.validUntil.toLocaleDateString("pt-BR")}` : ""}{quote.serviceOrder ? ` · ordem #${quote.serviceOrder.number}` : ""}</p></div>
                <div className="flex flex-wrap gap-2"><Link className="inline-flex min-h-10 items-center rounded-full border border-slate-200 px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50" href={`/painel/orcamentos/${quote.id}/imprimir`}>Abrir / salvar PDF</Link>{canCreate && quote.status === "DRAFT" ? <Link className="inline-flex min-h-10 items-center rounded-full border border-slate-200 px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50" href={`/painel/orcamentos?editar=${quote.id}`}>Editar</Link> : null}{canCreate ? <form action={duplicateQuote}><input name="id" type="hidden" value={quote.id} /><Button size="small" variant="secondary" type="submit">Duplicar</Button></form> : null}{phone.length >= 10 ? <a className="inline-flex min-h-10 items-center rounded-full bg-emerald-700 px-4 text-sm font-semibold text-white hover:bg-emerald-800" href={`https://wa.me/${phone}?text=${shareText}`} rel="noreferrer" target="_blank">Compartilhar no WhatsApp</a> : null}</div>
              </div>
              <div className="mt-4 flex flex-wrap gap-2 border-t border-slate-100 pt-4">
                {canCreate && quote.status === "DRAFT" ? <StatusAction id={quote.id} label="Marcar enviado" status="SENT" /> : null}
                {canCreate && quote.status === "SENT" ? <StatusAction id={quote.id} label="Aguardando aprovação" status="AWAITING_APPROVAL" /> : null}
                {quote.status === "SENT" || quote.status === "AWAITING_APPROVAL" ? <><StatusAction id={quote.id} label="Aprovar" status="APPROVED" /><StatusAction id={quote.id} label="Recusar" status="REJECTED" /></> : null}
                {canConvert && quote.status === "APPROVED" && !quote.serviceOrder ? <form action={convertQuoteToOrder}><input name="id" type="hidden" value={quote.id} /><Button size="small" type="submit">Criar ordem de serviço</Button></form> : null}
                {canCreate && !["APPROVED", "REJECTED", "CANCELLED"].includes(quote.status) ? <StatusAction id={quote.id} label="Cancelar" status="CANCELLED" secondary /> : null}
              </div>
            </BusinessCard>
          );
        }) : <BusinessCard title="Seus orçamentos"><p className="text-sm text-slate-500">Ainda não há orçamentos nesta organização.</p></BusinessCard>}
      </div>
    </BusinessShell>
  );
}

function StatusAction({ id, status, label, secondary = false }: { id: string; status: string; label: string; secondary?: boolean }) {
  return <form action={updateQuoteStatus}><input name="id" type="hidden" value={id} /><input name="status" type="hidden" value={status} /><Button size="small" variant={secondary ? "secondary" : "primary"} type="submit">{label}</Button></form>;
}

function Notice({ children, tone = "ok" }: { children: React.ReactNode; tone?: "ok" | "error" }) {
  return <p className={`mb-4 rounded-xl px-4 py-3 text-sm ${tone === "error" ? "bg-red-50 text-red-800" : "bg-emerald-50 text-emerald-800"}`}>{children}</p>;
}

function formatMoney(value: string) {
  return Number(value).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}
