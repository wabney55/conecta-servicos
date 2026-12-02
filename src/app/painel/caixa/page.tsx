import type { Metadata } from "next";
import { BusinessCard, BusinessInput, BusinessSelect, BusinessShell } from "@/components/business/business-shell";
import { Button } from "@/components/ui/button";
import { requireBusinessAccess } from "@/lib/tenant/business-access";
import { prisma } from "@/lib/prisma";
import { closeCashRegister, openCashRegister, registerCashMovement } from "./actions";

export const metadata: Metadata = { title: "Caixa" };

const cashMovementLabels = { ENTRY: "Entrada", EXIT: "Saída", WITHDRAWAL: "Sangria", SUPPLY: "Suprimento" } as const;

export default async function CashRegisterPage({ searchParams }: { searchParams: Promise<{ erro?: string; salvo?: string; fechado?: string }> }) {
  const context = await requireBusinessAccess("cash-register", "cash.view");
  const query = await searchParams;
  const [register, history, canManage] = await Promise.all([
    prisma.cashRegister.findFirst({ where: { tenantId: context.tenant.id, status: "OPEN" }, include: { movements: { orderBy: { createdAt: "desc" } }, openedBy: { select: { name: true } } }, orderBy: { openedAt: "desc" } }),
    prisma.cashRegister.findMany({ where: { tenantId: context.tenant.id, status: "CLOSED" }, include: { closedBy: { select: { name: true } } }, orderBy: { closedAt: "desc" }, take: 10 }),
    import("@/lib/permissions/service").then(({ hasPermission }) => hasPermission(context, "cash.manage")),
  ]);
  const expectedCents = register ? Math.round(register.openingAmount.toNumber() * 100) + register.movements.reduce((sum, movement) => {
    const amount = Math.round(movement.amount.toNumber() * 100);
    return sum + (["ENTRY", "SUPPLY"].includes(movement.type) ? amount : -amount);
  }, 0) : 0;

  return (
    <BusinessShell title="Caixa" description="Abra períodos de caixa, registre entradas e saídas e confira o fechamento.">
      {query.salvo ? <Notice>Movimentação registrada.</Notice> : null}{query.fechado ? <Notice>Caixa fechado e conferido.</Notice> : null}{query.erro ? <Notice tone="error">Não foi possível concluir. Confira se já existe um caixa aberto.</Notice> : null}
      {register ? <div className="grid gap-5 lg:grid-cols-[0.8fr_1.2fr]">
        <div className="space-y-5">
          <BusinessCard title="Caixa aberto">
            <p className="text-sm text-slate-600">Aberto por {register.openedBy.name} em {register.openedAt.toLocaleString("pt-BR")}.</p>
            <p className="mt-4 text-2xl font-semibold text-emerald-950">{formatMoney(expectedCents / 100)}</p><p className="text-xs text-slate-500">Saldo esperado agora</p>
            {canManage ? <form action={closeCashRegister} className="mt-5 space-y-3 border-t border-slate-100 pt-4"><input name="registerId" type="hidden" value={register.id} /><BusinessInput label="Valor contado no fechamento" min="0" name="closingAmount" required step="0.01" type="number" /><Button type="submit">Fechar caixa</Button></form> : null}
          </BusinessCard>
          {canManage ? <BusinessCard title="Registrar movimentação"><form action={registerCashMovement} className="space-y-3"><input name="registerId" type="hidden" value={register.id} /><BusinessSelect label="Tipo" name="type"><option value="ENTRY">Entrada</option><option value="EXIT">Saída</option><option value="SUPPLY">Suprimento</option><option value="WITHDRAWAL">Sangria</option></BusinessSelect><BusinessInput label="Valor (R$)" min="0.01" name="amount" required step="0.01" type="number" /><BusinessInput label="Descrição" maxLength={180} name="description" required /><Button type="submit">Registrar no caixa</Button></form></BusinessCard> : null}
        </div>
        <BusinessCard title="Movimentações deste caixa"><div className="space-y-3">{register.movements.length ? register.movements.map((movement) => <div className="flex items-center justify-between gap-3 border-b border-slate-100 pb-3" key={movement.id}><div><p className="text-sm font-medium text-slate-800">{movement.description}</p><p className="text-xs text-slate-500">{cashMovementLabels[movement.type]} · {movement.createdAt.toLocaleString("pt-BR")}</p></div><p className="text-sm font-semibold text-emerald-950">{formatMoney(movement.amount.toString())}</p></div>) : <p className="text-sm text-slate-500">Sem movimentações além do saldo de abertura.</p>}</div></BusinessCard>
      </div> : <BusinessCard title="Nenhum caixa aberto">{canManage ? <form action={openCashRegister} className="grid gap-3 sm:grid-cols-[1fr_2fr_auto]"><BusinessInput label="Saldo inicial (R$)" min="0" name="openingAmount" step="0.01" type="number" /><BusinessInput label="Observações" name="notes" /><div className="self-end"><Button type="submit">Abrir caixa</Button></div></form> : <p className="text-sm text-slate-500">Um proprietário ou administrador pode abrir um novo caixa.</p>}</BusinessCard>}
      {history.length ? <div className="mt-5"><BusinessCard title="Fechamentos recentes"><div className="divide-y divide-slate-100">{history.map((item) => <div className="flex flex-wrap justify-between gap-3 py-3 text-sm" key={item.id}><span>{item.closedAt?.toLocaleString("pt-BR")} · {item.closedBy?.name ?? "Fechado"}</span><span>Esperado {formatMoney(item.expectedAmount?.toString() ?? "0")} · contado {formatMoney(item.closingAmount?.toString() ?? "0")} · diferença {formatMoney(item.difference?.toString() ?? "0")}</span></div>)}</div></BusinessCard></div> : null}
    </BusinessShell>
  );
}

function Notice({ children, tone = "ok" }: { children: React.ReactNode; tone?: "ok" | "error" }) { return <p className={`mb-4 rounded-xl px-4 py-3 text-sm ${tone === "error" ? "bg-red-50 text-red-800" : "bg-emerald-50 text-emerald-800"}`}>{children}</p>; }
function formatMoney(value: string | number) { return Number(value).toLocaleString("pt-BR", { style: "currency", currency: "BRL" }); }
