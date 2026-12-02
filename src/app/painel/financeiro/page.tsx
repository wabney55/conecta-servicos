import type { Metadata } from "next";
import { BusinessCard, BusinessInput, BusinessSelect, BusinessShell } from "@/components/business/business-shell";
import { Button } from "@/components/ui/button";
import { requireBusinessAccess } from "@/lib/tenant/business-access";
import { prisma } from "@/lib/prisma";
import { createFinancialTransaction, setFinancialStatus } from "./actions";

export const metadata: Metadata = { title: "Financeiro" };

const transactionLabels = { INCOME: "Receita", EXPENSE: "Despesa" } as const;
const financialStatusLabels = { PENDING: "Pendente", PAID: "Pago", CANCELLED: "Cancelado" } as const;

export default async function FinancePage({ searchParams }: { searchParams: Promise<{ erro?: string; salvo?: string }> }) {
  const context = await requireBusinessAccess("finance", "finance.view");
  const query = await searchParams;
  const [transactions, customers, quotes, orders, canManage] = await Promise.all([
    prisma.financialTransaction.findMany({ where: { tenantId: context.tenant.id }, include: { category: { select: { name: true } }, customer: { select: { name: true } }, quote: { select: { number: true } }, serviceOrder: { select: { number: true } } }, orderBy: [{ dueAt: "asc" }, { createdAt: "desc" }], take: 100 }),
    prisma.customer.findMany({ where: { tenantId: context.tenant.id, isArchived: false }, select: { id: true, name: true }, orderBy: { name: "asc" } }),
    prisma.quote.findMany({ where: { tenantId: context.tenant.id }, select: { id: true, number: true }, orderBy: { createdAt: "desc" }, take: 50 }),
    prisma.serviceOrder.findMany({ where: { tenantId: context.tenant.id }, select: { id: true, number: true }, orderBy: { createdAt: "desc" }, take: 50 }),
    import("@/lib/permissions/service").then(({ hasPermission }) => hasPermission(context, "finance.manage")),
  ]);
  const incomePaid = sumTransactions(transactions.filter((item) => item.type === "INCOME" && item.status === "PAID").map((item) => item.amount.toString()));
  const expensePaid = sumTransactions(transactions.filter((item) => item.type === "EXPENSE" && item.status === "PAID").map((item) => item.amount.toString()));
  const due = sumTransactions(transactions.filter((item) => item.status === "PENDING").map((item) => item.amount.toString()));

  return (
    <BusinessShell title="Financeiro" description="Registre contas a pagar e receber e acompanhe valores confirmados e pendentes.">
      {query.salvo ? <Notice>Movimentação salva.</Notice> : null}{query.erro ? <Notice tone="error">Não foi possível salvar. Confira os dados e os vínculos informados.</Notice> : null}
      <div className="mb-5 grid gap-3 sm:grid-cols-3"><Metric label="Receitas pagas" value={formatMoney(incomePaid)} /><Metric label="Despesas pagas" value={formatMoney(expensePaid)} /><Metric label="Valores pendentes" value={formatMoney(due)} /></div>
      <div className="grid gap-5 lg:grid-cols-[0.85fr_1.15fr]">
        {canManage ? <BusinessCard title="Nova movimentação"><form action={createFinancialTransaction} className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-2"><BusinessSelect label="Tipo" name="type"><option value="INCOME">Receita</option><option value="EXPENSE">Despesa</option></BusinessSelect><BusinessInput label="Valor (R$)" min="0.01" name="amount" required step="0.01" type="number" /></div>
          <BusinessInput label="Descrição" maxLength={180} name="description" required />
          <div className="grid gap-3 sm:grid-cols-2"><BusinessInput label="Categoria" maxLength={120} name="category" /><BusinessInput label="Vencimento" name="dueAt" type="date" /></div>
          <BusinessSelect label="Cliente (opcional)" name="customerId"><option value="">Sem vínculo</option>{customers.map((customer) => <option key={customer.id} value={customer.id}>{customer.name}</option>)}</BusinessSelect>
          <div className="grid gap-3 sm:grid-cols-2"><BusinessSelect label="Orçamento" name="quoteId"><option value="">Sem vínculo</option>{quotes.map((quote) => <option key={quote.id} value={quote.id}>#{quote.number}</option>)}</BusinessSelect><BusinessSelect label="Ordem de serviço" name="serviceOrderId"><option value="">Sem vínculo</option>{orders.map((order) => <option key={order.id} value={order.id}>#{order.number}</option>)}</BusinessSelect></div>
          <BusinessInput label="Forma de pagamento" maxLength={80} name="paymentMethod" />
          <label className="block space-y-1.5 text-sm font-medium text-slate-700"><span>Observações</span><textarea className="min-h-20 w-full rounded-xl border border-slate-200 p-3 text-sm" maxLength={2000} name="notes" /></label>
          <Button type="submit">Salvar como pendente</Button>
        </form></BusinessCard> : null}
        <div className="space-y-4">
          {transactions.length ? transactions.map((transaction) => <BusinessCard key={transaction.id} title={`${transactionLabels[transaction.type]} · ${transaction.description}`}>
            <div className="flex flex-wrap items-center justify-between gap-3"><div><p className={`text-xl font-semibold ${transaction.type === "INCOME" ? "text-emerald-800" : "text-slate-900"}`}>{formatMoney(Number(transaction.amount.toString()))}</p><p className="mt-1 text-xs text-slate-500">{financialStatusLabels[transaction.status]} · {transaction.category?.name ?? "Sem categoria"}{transaction.dueAt ? ` · venc. ${transaction.dueAt.toLocaleDateString("pt-BR")}` : ""}</p><p className="mt-1 text-xs text-slate-500">{transaction.customer?.name ?? ""}{transaction.quote ? ` · orçamento #${transaction.quote.number}` : ""}{transaction.serviceOrder ? ` · ordem #${transaction.serviceOrder.number}` : ""}</p></div>
              {canManage && transaction.status === "PENDING" ? <div className="flex gap-2"><StatusForm id={transaction.id} status="PAID" label="Baixar" /><StatusForm id={transaction.id} status="CANCELLED" label="Cancelar" secondary /></div> : null}
            </div>
          </BusinessCard>) : <BusinessCard title="Movimentações"><p className="text-sm text-slate-500">Ainda não há receitas ou despesas registradas.</p></BusinessCard>}
        </div>
      </div>
      <p className="mt-5 text-xs text-slate-500">Este controle é interno ao seu negócio e separado de cobranças e pagamentos da assinatura Conecta Serviços.</p>
    </BusinessShell>
  );
}

function StatusForm({ id, status, label, secondary = false }: { id: string; status: "PAID" | "CANCELLED"; label: string; secondary?: boolean }) { return <form action={setFinancialStatus}><input name="id" type="hidden" value={id} /><input name="status" type="hidden" value={status} /><Button size="small" type="submit" variant={secondary ? "secondary" : "primary"}>{label}</Button></form>; }
function Metric({ label, value }: { label: string; value: string }) { return <div className="rounded-2xl border border-slate-200 bg-white p-4"><p className="text-xs text-slate-500">{label}</p><p className="mt-1 text-xl font-semibold text-emerald-950">{value}</p></div>; }
function Notice({ children, tone = "ok" }: { children: React.ReactNode; tone?: "ok" | "error" }) { return <p className={`mb-4 rounded-xl px-4 py-3 text-sm ${tone === "error" ? "bg-red-50 text-red-800" : "bg-emerald-50 text-emerald-800"}`}>{children}</p>; }
function sumTransactions(amounts: string[]) { return amounts.reduce((sum, amount) => sum + Math.round(Number(amount) * 100), 0) / 100; }
function formatMoney(value: number) { return value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" }); }
