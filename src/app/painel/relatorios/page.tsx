import type { Metadata } from "next";
import { BusinessCard, BusinessShell } from "@/components/business/business-shell";
import { requireBusinessAccess } from "@/lib/tenant/business-access";
import { hasModuleAccess } from "@/lib/monetization/access";
import { prisma } from "@/lib/prisma";

export const metadata: Metadata = { title: "Relatórios" };

export default async function ReportsPage() {
  const context = await requireBusinessAccess("reports", "reports.view");
  const available = Object.fromEntries(await Promise.all(["customers", "quotes", "service-orders", "inventory", "finance"].map(async (code) => [code, await hasModuleAccess(context.tenant.id, code)]))) as Record<string, boolean>;
  const [customers, quotes, orders, products, transactions] = await Promise.all([
    available.customers ? prisma.customer.count({ where: { tenantId: context.tenant.id, isArchived: false } }) : 0,
    available.quotes ? prisma.quote.findMany({ where: { tenantId: context.tenant.id }, select: { status: true, total: true } }) : [],
    available["service-orders"] ? prisma.serviceOrder.findMany({ where: { tenantId: context.tenant.id }, select: { status: true, total: true } }) : [],
    available.inventory ? prisma.product.findMany({ where: { tenantId: context.tenant.id, isArchived: false }, select: { quantity: true, minimum: true } }) : [],
    available.finance ? prisma.financialTransaction.findMany({ where: { tenantId: context.tenant.id, status: "PAID" }, select: { type: true, amount: true } }) : [],
  ]);
  const income = sum((transactions as { type: string; amount: { toString(): string } }[]).filter((item) => item.type === "INCOME").map((item) => item.amount.toString()));
  const expenses = sum((transactions as { type: string; amount: { toString(): string } }[]).filter((item) => item.type === "EXPENSE").map((item) => item.amount.toString()));
  const lowStock = (products as { quantity: { toNumber(): number }; minimum: { toNumber(): number } }[]).filter((product) => product.quantity.toNumber() <= product.minimum.toNumber()).length;
  const quoteRows = quotes as { status: string; total: { toString(): string } }[];
  const orderRows = orders as { status: string; total: { toString(): string } }[];
  const approved = quoteRows.filter((item) => item.status === "APPROVED");
  const completedOrders = orderRows.filter((item) => item.status === "COMPLETED");

  return (
    <BusinessShell title="Relatórios" description="Indicadores calculados a partir dos registros da sua organização.">
      <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
        {available.customers ? <Metric label="Clientes ativos" value={String(customers)} /> : null}
        {available.quotes ? <><Metric label="Orçamentos emitidos" value={String(quoteRows.length)} /><Metric label="Orçamentos aprovados" value={String(approved.length)} /><Metric label="Valor aprovado" value={formatMoney(sum(approved.map((item) => item.total.toString())))} /></> : null}
        {available["service-orders"] ? <><Metric label="Ordens de serviço" value={String(orderRows.length)} /><Metric label="Serviços concluídos" value={String(completedOrders.length)} /><Metric label="Valor concluído" value={formatMoney(sum(completedOrders.map((item) => item.total.toString())))} /></> : null}
        {available.inventory ? <><Metric label="Produtos ativos" value={String((products as unknown[]).length)} /><Metric label="Produtos abaixo do mínimo" value={String(lowStock)} /></> : null}
        {available.finance ? <><Metric label="Receitas pagas" value={formatMoney(income)} /><Metric label="Despesas pagas" value={formatMoney(expenses)} /><Metric label="Saldo recebido" value={formatMoney(income - expenses)} /></> : null}
      </div>
      <div className="mt-5"><BusinessCard title="Como ler os valores"><p className="text-sm leading-6 text-slate-600">Receitas e despesas mostram somente transações baixadas. Orçamentos e ordens mostram valores registrados, não valores recebidos. Os módulos sem acesso ativo não aparecem neste relatório.</p></BusinessCard></div>
    </BusinessShell>
  );
}

function Metric({ label, value }: { label: string; value: string }) { return <div className="rounded-2xl border border-slate-200 bg-white p-5"><p className="text-sm text-slate-500">{label}</p><p className="mt-2 text-2xl font-semibold text-emerald-950">{value}</p></div>; }
function sum(amounts: string[]) { return amounts.reduce((total, amount) => total + Math.round(Number(amount) * 100), 0) / 100; }
function formatMoney(value: number) { return value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" }); }
