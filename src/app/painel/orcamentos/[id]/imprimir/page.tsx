import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { PrintButton } from "@/components/business/print-button";
import { requireBusinessAccess } from "@/lib/tenant/business-access";
import { prisma } from "@/lib/prisma";

export const metadata: Metadata = { title: "Orçamento" };

export default async function PrintQuotePage({ params }: { params: Promise<{ id: string }> }) {
  const context = await requireBusinessAccess("quotes", "quotes.view");
  const { id } = await params;
  const quote = await prisma.quote.findFirst({
    where: { id, tenantId: context.tenant.id },
    include: { customer: true, items: { orderBy: { id: "asc" } } },
  });
  if (!quote) notFound();
  const profile = await prisma.providerProfile.findUnique({ where: { tenantId: context.tenant.id }, select: { displayName: true, phone: true, whatsapp: true } });
  const subtotal = quote.items.reduce((sum, item) => sum + Number(item.total.toString()), 0) + Number(quote.laborCost.toString());

  return (
    <main className="min-h-screen bg-slate-100 px-4 py-8 print:bg-white print:p-0">
      <div className="mx-auto max-w-4xl">
        <div className="mb-4 flex justify-between print:hidden"><Link className="rounded-full border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700" href="/painel/orcamentos">Voltar aos orçamentos</Link><PrintButton /></div>
        <article className="rounded-2xl bg-white p-8 shadow-sm print:rounded-none print:p-0 print:shadow-none sm:p-12">
          <header className="flex flex-wrap justify-between gap-5 border-b border-slate-200 pb-6"><div><p className="text-xs font-bold uppercase tracking-[0.16em] text-emerald-800">Proposta de serviço</p><h1 className="mt-2 text-3xl font-semibold text-emerald-950">Orçamento #{quote.number}</h1><p className="mt-2 text-sm text-slate-500">Emitido em {quote.issuedAt.toLocaleDateString("pt-BR")}{quote.validUntil ? ` · válido até ${quote.validUntil.toLocaleDateString("pt-BR")}` : ""}</p></div><div className="text-right"><p className="text-lg font-semibold text-emerald-950">{profile?.displayName ?? context.tenant.name}</p>{profile?.phone || profile?.whatsapp ? <p className="mt-1 text-sm text-slate-500">{profile.whatsapp ?? profile.phone}</p> : null}</div></header>
          <section className="grid gap-5 border-b border-slate-200 py-6 sm:grid-cols-2"><div><p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Cliente</p><p className="mt-2 font-semibold text-slate-900">{quote.customer.name}</p><p className="mt-1 text-sm text-slate-600">{quote.customer.email ?? ""}</p><p className="text-sm text-slate-600">{quote.customer.whatsapp ?? quote.customer.phone ?? ""}</p><p className="text-sm text-slate-600">{quote.customer.address ?? ""}{quote.customer.city ? ` · ${quote.customer.city}` : ""}</p></div><div><p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Descrição</p><p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-slate-700">{quote.description || "Serviços e itens conforme detalhamento abaixo."}</p></div></section>
          <table className="w-full border-collapse text-left text-sm"><thead><tr className="border-b border-slate-200 text-xs uppercase tracking-wide text-slate-500"><th className="py-3 pr-3">Item</th><th className="px-3 py-3 text-right">Qtd.</th><th className="px-3 py-3 text-right">Unitário</th><th className="py-3 pl-3 text-right">Total</th></tr></thead><tbody>{quote.items.map((item) => <tr className="border-b border-slate-100" key={item.id}><td className="py-3 pr-3 text-slate-800">{item.name}</td><td className="px-3 py-3 text-right">{item.quantity.toString()}</td><td className="px-3 py-3 text-right">{formatMoney(item.unitPrice.toString())}</td><td className="py-3 pl-3 text-right">{formatMoney(item.total.toString())}</td></tr>)}</tbody></table>
          <div className="ml-auto mt-5 max-w-xs space-y-2 text-sm"><Line label="Serviços e produtos" value={formatMoney(subtotal.toFixed(2))} /><Line label="Desconto" value={`− ${formatMoney(quote.discount.toString())}`} /><div className="flex justify-between border-t border-slate-200 pt-3 text-base font-bold text-emerald-950"><span>Total</span><span>{formatMoney(quote.total.toString())}</span></div></div>
          <section className="mt-8 grid gap-5 border-t border-slate-200 pt-6 sm:grid-cols-2"><div><p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Condições de pagamento</p><p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-slate-700">{quote.paymentTerms || "A combinar."}</p><p className="mt-4 text-xs font-semibold uppercase tracking-wide text-slate-500">Prazo de execução</p><p className="mt-2 text-sm text-slate-700">{quote.executionDeadline || "A combinar."}</p></div><div><p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Observações</p><p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-slate-700">{quote.notes || "—"}</p></div></section>
          <footer className="mt-12 grid grid-cols-2 gap-8 text-center text-xs text-slate-500"><div className="border-t border-slate-300 pt-2">{profile?.displayName ?? context.tenant.name}</div><div className="border-t border-slate-300 pt-2">Assinatura do cliente</div></footer>
        </article>
      </div>
    </main>
  );
}

function Line({ label, value }: { label: string; value: string }) { return <div className="flex justify-between text-slate-600"><span>{label}</span><span>{value}</span></div>; }
function formatMoney(value: string) { return Number(value).toLocaleString("pt-BR", { style: "currency", currency: "BRL" }); }
