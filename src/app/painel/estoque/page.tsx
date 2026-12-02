import type { Metadata } from "next";
import { BusinessCard, BusinessInput, BusinessSelect, BusinessShell } from "@/components/business/business-shell";
import { Button } from "@/components/ui/button";
import { requireBusinessAccess } from "@/lib/tenant/business-access";
import { prisma } from "@/lib/prisma";
import { createProduct, registerStockMovement, setProductArchived, updateProduct } from "./actions";

export const metadata: Metadata = { title: "Estoque" };

const movementLabels = { ENTRY: "Entrada", EXIT: "Saída", ADJUSTMENT: "Ajuste", LOSS: "Perda", RETURN: "Devolução", SERVICE_CONSUMPTION: "Consumo em serviço" } as const;

export default async function InventoryPage({ searchParams }: { searchParams: Promise<{ erro?: string; salvo?: string; archived?: string }> }) {
  const context = await requireBusinessAccess("inventory", "inventory.view");
  const query = await searchParams;
  const archived = query.archived === "1";
  const [products, orders, canManage] = await Promise.all([
    prisma.product.findMany({ where: { tenantId: context.tenant.id, isArchived: archived }, include: { category: { select: { name: true } }, supplier: { select: { name: true } }, movements: { orderBy: { createdAt: "desc" }, take: 5 } }, orderBy: { name: "asc" } }),
    prisma.serviceOrder.findMany({ where: { tenantId: context.tenant.id, status: { notIn: ["COMPLETED", "CANCELLED"] } }, select: { id: true, number: true, description: true }, orderBy: { createdAt: "desc" } }),
    import("@/lib/permissions/service").then(({ hasPermission }) => hasPermission(context, "inventory.manage")),
  ]);
  const lowStock = archived ? 0 : products.filter((product) => product.quantity.lte(product.minimum)).length;

  return (
    <BusinessShell title="Estoque" description="Cadastre produtos e registre entradas, saídas, perdas e consumo em serviços.">
      {query.salvo ? <Notice>Estoque atualizado.</Notice> : null}{query.erro ? <Notice tone="error">Não foi possível salvar. Verifique o código ou se existe saldo suficiente.</Notice> : null}
      <div className="mb-5 flex flex-wrap items-center gap-3"><div className="grid flex-1 gap-3 sm:grid-cols-3"><Metric label={archived ? "Produtos arquivados" : "Produtos ativos"} value={products.length.toString()} /><Metric label="Estoque baixo" value={lowStock.toString()} /><Metric label="Movimentações recentes" value={products.reduce((sum, product) => sum + product.movements.length, 0).toString()} /></div><a className="text-xs font-semibold text-emerald-800 hover:underline" href={`/painel/estoque?archived=${archived ? "0" : "1"}`}>{archived ? "Ver ativos" : "Ver arquivados"}</a></div>
      <div className="grid gap-5 lg:grid-cols-[0.8fr_1.2fr]">
        {canManage ? <BusinessCard title="Cadastrar produto"><form action={createProduct} className="space-y-3">
          <BusinessInput label="Nome" maxLength={140} name="name" required /><div className="grid gap-3 sm:grid-cols-2"><BusinessInput label="Código" name="code" /><BusinessInput label="Categoria" name="category" /></div>
          <BusinessInput label="Fornecedor" name="supplier" />
          <div className="grid gap-3 sm:grid-cols-2"><BusinessInput defaultValue="un" label="Unidade" name="unit" /><BusinessInput label="Localização" name="location" /></div>
          <div className="grid gap-3 sm:grid-cols-2"><BusinessInput label="Custo unitário (R$)" min="0" name="cost" step="0.01" type="number" /><BusinessInput label="Preço de venda (R$)" min="0" name="salePrice" step="0.01" type="number" /></div>
          <div className="grid gap-3 sm:grid-cols-2"><BusinessInput label="Saldo inicial" min="0" name="quantity" step="0.001" type="number" /><BusinessInput label="Estoque mínimo" min="0" name="minimum" step="0.001" type="number" /></div>
          <Button type="submit">Cadastrar produto</Button>
        </form></BusinessCard> : null}
        <div className="space-y-4">
          {products.length ? products.map((product) => <BusinessCard key={product.id} title={product.name}>
            <div className="flex flex-wrap items-baseline justify-between gap-2"><p className={`text-xl font-semibold ${product.quantity.lte(product.minimum) ? "text-amber-800" : "text-emerald-950"}`}>{product.quantity.toString()} {product.unit}{product.quantity.lte(product.minimum) ? " · estoque baixo" : ""}</p><p className="text-xs text-slate-500">mínimo {product.minimum.toString()} · {product.category?.name ?? "Sem categoria"}{product.code ? ` · cód. ${product.code}` : ""}</p></div>
            <p className="mt-1 text-xs text-slate-500">{product.supplier ? `Fornecedor: ${product.supplier.name}` : "Sem fornecedor vinculado"}{product.location ? ` · ${product.location}` : ""}</p>
            {product.movements.length ? <div className="mt-3 space-y-1 border-t border-slate-100 pt-3 text-xs text-slate-500">{product.movements.map((movement) => <p key={movement.id}>{movement.createdAt.toLocaleString("pt-BR")} · {movementLabels[movement.type]} · {movement.quantity.toString()} · {movement.reason}</p>)}</div> : null}
            {canManage && !archived ? <div className="mt-4 grid gap-3 border-t border-slate-100 pt-4">
              <details><summary className="cursor-pointer text-sm font-semibold text-emerald-800">Editar dados do produto</summary><form action={updateProduct} className="mt-3 grid gap-3 sm:grid-cols-2"><input name="id" type="hidden" value={product.id} /><BusinessInput defaultValue={product.name} label="Nome" name="name" required /><BusinessInput defaultValue={product.code ?? ""} label="Código" name="code" /><BusinessInput defaultValue={product.category?.name ?? ""} label="Categoria" name="category" /><BusinessInput defaultValue={product.supplier?.name ?? ""} label="Fornecedor" name="supplier" /><BusinessInput defaultValue={product.unit} label="Unidade" name="unit" /><BusinessInput defaultValue={product.location} label="Localização" name="location" /><BusinessInput defaultValue={product.cost.toString()} label="Custo unitário (R$)" min="0" name="cost" step="0.01" type="number" /><BusinessInput defaultValue={product.salePrice?.toString() ?? ""} label="Preço de venda (R$)" min="0" name="salePrice" step="0.01" type="number" /><BusinessInput defaultValue={product.minimum.toString()} label="Estoque mínimo" min="0" name="minimum" step="0.001" type="number" /><div className="self-end"><Button size="small" type="submit">Salvar dados</Button></div></form></details>
              <form action={registerStockMovement} className="grid gap-2 sm:grid-cols-[120px_110px_1fr_1fr_auto]">
                <input name="productId" type="hidden" value={product.id} />
                <BusinessSelect label="Movimento" name="type"><option value="ENTRY">Entrada</option><option value="EXIT">Saída</option><option value="LOSS">Perda</option><option value="RETURN">Devolução</option><option value="SERVICE_CONSUMPTION">Uso em serviço</option><option value="ADJUSTMENT">Ajuste ±</option></BusinessSelect>
                <BusinessInput label="Qtd. (± no ajuste)" name="quantity" step="0.001" type="number" />
                <BusinessInput label="Justificativa" maxLength={500} name="reason" required />
                <BusinessSelect label="Ordem (opcional)" name="serviceOrderId"><option value="">Sem vínculo</option>{orders.map((order) => <option key={order.id} value={order.id}>#{order.number} · {order.description.slice(0, 25)}</option>)}</BusinessSelect>
                <div className="self-end"><Button size="small" type="submit">Registrar</Button></div>
              </form>
              <form action={setProductArchived}><input name="id" type="hidden" value={product.id} /><input name="isArchived" type="hidden" value="true" /><Button size="small" variant="secondary" type="submit">Arquivar produto</Button></form>
            </div> : null}
            {canManage && archived ? <form action={setProductArchived} className="mt-4"><input name="id" type="hidden" value={product.id} /><input name="isArchived" type="hidden" value="false" /><Button size="small" variant="secondary" type="submit">Reativar produto</Button></form> : null}
          </BusinessCard>) : <BusinessCard title="Produtos"><p className="text-sm text-slate-500">Nenhum produto cadastrado.</p></BusinessCard>}
        </div>
      </div>
    </BusinessShell>
  );
}

function Metric({ label, value }: { label: string; value: string }) { return <div className="rounded-2xl border border-slate-200 bg-white p-4"><p className="text-xs text-slate-500">{label}</p><p className="mt-1 text-2xl font-semibold text-emerald-950">{value}</p></div>; }
function Notice({ children, tone = "ok" }: { children: React.ReactNode; tone?: "ok" | "error" }) { return <p className={`mb-4 rounded-xl px-4 py-3 text-sm ${tone === "error" ? "bg-red-50 text-red-800" : "bg-emerald-50 text-emerald-800"}`}>{children}</p>; }
