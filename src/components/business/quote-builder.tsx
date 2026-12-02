"use client";

import { useMemo, useState, type FormEvent } from "react";
import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { BusinessInput, BusinessSelect } from "@/components/business/business-shell";

export type QuoteDraft = {
  id?: string;
  customerId: string;
  description: string;
  laborCost: string;
  discount: string;
  validUntil: string;
  paymentTerms: string;
  notes: string;
  executionDeadline: string;
  items: { name: string; quantity: string; unitPrice: string }[];
};

export function QuoteBuilder({
  customers,
  initial,
  action,
}: {
  customers: { id: string; name: string }[];
  initial?: QuoteDraft;
  action: (formData: FormData) => void | Promise<void>;
}) {
  const [items, setItems] = useState(initial?.items.length ? initial.items : [{ name: "", quantity: "1", unitPrice: "" }]);
  const serializedItems = useMemo(() => JSON.stringify(items), [items]);

  function submit(event: FormEvent<HTMLFormElement>) {
    const invalid = items.some((item) => !item.name.trim() || Number(item.quantity) <= 0 || Number(item.unitPrice) < 0 || !Number.isFinite(Number(item.unitPrice)));
    if (invalid) {
      event.preventDefault();
      window.alert("Preencha cada item com descrição, quantidade e valor válidos.");
    }
  }

  return (
    <form action={action} className="space-y-3" onSubmit={submit}>
      {initial?.id ? <input name="id" type="hidden" value={initial.id} /> : null}
      <input name="items" type="hidden" value={serializedItems} />
      <BusinessSelect defaultValue={initial?.customerId ?? ""} label="Cliente" name="customerId" required>
        <option value="">Selecione</option>{customers.map((customer) => <option key={customer.id} value={customer.id}>{customer.name}</option>)}
      </BusinessSelect>
      <label className="block space-y-1.5 text-sm font-medium text-slate-700"><span>Descrição do serviço</span><textarea className="min-h-20 w-full rounded-xl border border-slate-200 p-3 text-sm" defaultValue={initial?.description} name="description" /></label>
      <div className="space-y-2 rounded-xl border border-slate-200 p-3">
        <div className="flex items-center justify-between"><p className="text-sm font-semibold text-slate-800">Itens do orçamento</p><Button onClick={() => setItems((current) => [...current, { name: "", quantity: "1", unitPrice: "" }])} size="small" type="button" variant="secondary"><Plus className="size-4" /> Adicionar item</Button></div>
        {items.map((item, index) => (
          <div className="grid gap-2 sm:grid-cols-[1fr_90px_120px_38px]" key={index}>
            <BusinessInput aria-label="Descrição do item" label="Item" onChange={(event) => setItems((current) => current.map((row, rowIndex) => rowIndex === index ? { ...row, name: event.target.value } : row))} placeholder="Serviço ou produto" value={item.name} />
            <BusinessInput aria-label="Quantidade" label="Qtd." min="0.001" onChange={(event) => setItems((current) => current.map((row, rowIndex) => rowIndex === index ? { ...row, quantity: event.target.value } : row))} step="0.001" type="number" value={item.quantity} />
            <BusinessInput aria-label="Valor unitário" label="Valor unitário" min="0" onChange={(event) => setItems((current) => current.map((row, rowIndex) => rowIndex === index ? { ...row, unitPrice: event.target.value } : row))} step="0.01" type="number" value={item.unitPrice} />
            <button aria-label="Remover item" className="flex h-11 items-center justify-center rounded-xl text-slate-500 hover:bg-red-50 hover:text-red-700" disabled={items.length === 1} onClick={() => setItems((current) => current.filter((_, rowIndex) => rowIndex !== index))} type="button"><Trash2 className="size-4" /></button>
          </div>
        ))}
      </div>
      <div className="grid gap-3 sm:grid-cols-2"><BusinessInput defaultValue={initial?.laborCost ?? "0"} label="Mão de obra (R$)" min="0" name="laborCost" step="0.01" type="number" /><BusinessInput defaultValue={initial?.discount ?? "0"} label="Desconto (R$)" min="0" name="discount" step="0.01" type="number" /></div>
      <BusinessInput defaultValue={initial?.validUntil ?? ""} label="Validade" name="validUntil" type="date" />
      <BusinessInput defaultValue={initial?.executionDeadline ?? ""} label="Prazo de execução" name="executionDeadline" />
      <BusinessInput defaultValue={initial?.paymentTerms ?? ""} label="Condições de pagamento" name="paymentTerms" />
      <label className="block space-y-1.5 text-sm font-medium text-slate-700"><span>Observações</span><textarea className="min-h-20 w-full rounded-xl border border-slate-200 p-3 text-sm" defaultValue={initial?.notes} name="notes" /></label>
      <Button type="submit">{initial?.id ? "Salvar orçamento" : "Criar orçamento"}</Button>
    </form>
  );
}
