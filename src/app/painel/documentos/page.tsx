import type { Metadata } from "next";
import { Download, FileText, FolderOpen, Trash2, Upload } from "lucide-react";
import { BusinessCard, BusinessSelect, BusinessShell } from "@/components/business/business-shell";
import { Button } from "@/components/ui/button";
import { DocumentBlobUploadForm } from "@/components/business/document-blob-upload-form";
import { hasPermission } from "@/lib/permissions/service";
import { requireBusinessAccess } from "@/lib/tenant/business-access";
import { prisma } from "@/lib/prisma";
import { deleteDocument, uploadDocument } from "./actions";

export const metadata: Metadata = { title: "Documentos" };

export default async function DocumentsPage({ searchParams }: { searchParams: Promise<{ salvo?: string; removido?: string; erro?: string }> }) {
  const context = await requireBusinessAccess("documents", "documents.view");
  const query = await searchParams;
  const canManage = await hasPermission(context, "documents.manage");
  const [documents, usage, module, customers, quotes, serviceOrders] = await Promise.all([
    prisma.document.findMany({ where: { tenantId: context.tenant.id }, orderBy: { createdAt: "desc" }, take: 100 }),
    prisma.document.aggregate({ where: { tenantId: context.tenant.id }, _sum: { size: true }, _count: { _all: true } }),
    prisma.platformModule.findUnique({ where: { code: "documents" }, select: { limits: true } }),
    canManage ? prisma.customer.findMany({ where: { tenantId: context.tenant.id, isArchived: false }, orderBy: { name: "asc" }, take: 200, select: { id: true, name: true } }) : [],
    canManage ? prisma.quote.findMany({ where: { tenantId: context.tenant.id }, orderBy: { createdAt: "desc" }, take: 200, select: { id: true, number: true, customer: { select: { name: true } } } }) : [],
    canManage ? prisma.serviceOrder.findMany({ where: { tenantId: context.tenant.id }, orderBy: { createdAt: "desc" }, take: 200, select: { id: true, number: true, customer: { select: { name: true } } } }) : [],
  ]);
  const limits = module?.limits;
  const maxStorageMb = typeof limits === "object" && limits !== null && !Array.isArray(limits) && typeof limits.storageMb === "number" ? limits.storageMb : 100;
  const maxFileSizeMb = typeof limits === "object" && limits !== null && !Array.isArray(limits) && typeof limits.maxFileSizeMb === "number" ? limits.maxFileSizeMb : 10;
  const usedBytes = usage._sum.size ?? 0;
  const errorMessages: Record<string, string> = {
    arquivo: "Escolha um arquivo antes de enviar.",
    tamanho: `Cada arquivo pode ter até ${maxFileSizeMb} MB.`,
    "limite-armazenamento": "O limite de armazenamento deste módulo foi atingido.",
    formato: "Envie somente PDF, JPG, PNG ou WEBP válidos.",
    associacao: "A associação escolhida não está disponível nesta organização.",
    salvar: "Não foi possível salvar o arquivo. Tente novamente.",
    armazenamento: "O armazenamento de documentos ainda não foi configurado para esta hospedagem.",
  };

  return (
    <BusinessShell title="Documentos" description="Guarde arquivos ligados aos clientes, orçamentos e ordens de serviço da sua organização.">
      {query.salvo ? <p className="mb-5 rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-800">Documento enviado.</p> : null}
      {query.removido ? <p className="mb-5 rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-800">Documento removido.</p> : null}
      {query.erro ? <p className="mb-5 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{errorMessages[query.erro] ?? "Não foi possível concluir a operação."}</p> : null}

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.4fr)_minmax(18rem,0.6fr)]">
        <BusinessCard title="Arquivos salvos">
          <div className="mb-4 flex items-center justify-between gap-3 rounded-xl bg-slate-50 px-4 py-3">
            <span className="text-sm text-slate-600">{usage._count._all} arquivo(s)</span>
            <span className="text-xs font-semibold text-emerald-900">{formatBytes(usedBytes)} de {maxStorageMb} MB</span>
          </div>
          <div className="space-y-3">
            {documents.length ? documents.map((document) => (
              <article className="flex flex-col gap-3 rounded-xl border border-slate-200 p-4 sm:flex-row sm:items-center sm:justify-between" key={document.id}>
                <div className="flex min-w-0 items-start gap-3">
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-[#e9f4d7] text-emerald-950"><FileText className="size-4.5" /></span>
                  <div className="min-w-0">
                    <p className="break-all text-sm font-semibold text-emerald-950">{document.fileName}</p>
                    <p className="mt-1 text-xs text-slate-500">{document.entityName ?? "Geral"} · {formatBytes(document.size)} · {document.createdAt.toLocaleDateString("pt-BR")}</p>
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <a aria-label={`Baixar ${document.fileName}`} className="inline-flex min-h-10 items-center gap-2 rounded-full border border-slate-200 px-3 text-xs font-semibold text-emerald-950 hover:bg-emerald-50" download href={`/api/documents/${document.id}`}><Download className="size-4" /> Baixar</a>
                  {canManage ? <form action={deleteDocument}><input name="id" type="hidden" value={document.id} /><button aria-label={`Remover ${document.fileName}`} className="inline-flex size-10 items-center justify-center rounded-full border border-red-100 text-red-700 hover:bg-red-50" type="submit"><Trash2 className="size-4" /></button></form> : null}
                </div>
              </article>
            )) : <div className="rounded-xl border border-dashed border-slate-300 px-5 py-10 text-center"><FolderOpen className="mx-auto size-7 text-slate-400" /><p className="mt-3 text-sm font-medium text-slate-700">Nenhum documento enviado</p><p className="mt-1 text-xs text-slate-500">Os arquivos aparecerão aqui depois do primeiro envio.</p></div>}
          </div>
        </BusinessCard>

        {canManage ? <BusinessCard title="Enviar documento">
          <p className="mb-4 text-sm leading-6 text-slate-600">PDF e imagens JPG, PNG ou WEBP. Até {maxFileSizeMb} MB por arquivo.</p>
          {process.env.BLOB_READ_WRITE_TOKEN ? <DocumentBlobUploadForm
            tenantId={context.tenant.id}
            maxFileSizeBytes={maxFileSizeMb * 1024 * 1024}
            groups={[
              { label: "Clientes", type: "CUSTOMER", options: customers.map((customer) => ({ id: customer.id, label: customer.name })) },
              { label: "Orçamentos", type: "QUOTE", options: quotes.map((quote) => ({ id: quote.id, label: `#${quote.number} · ${quote.customer.name}` })) },
              { label: "Ordens de serviço", type: "SERVICE_ORDER", options: serviceOrders.map((order) => ({ id: order.id, label: `#${order.number} · ${order.customer.name}` })) },
            ]}
          /> : process.env.VERCEL ? <p className="rounded-xl bg-amber-50 p-4 text-sm leading-6 text-amber-900">Configure o armazenamento privado da hospedagem para ativar o envio de documentos.</p> : <form action={uploadDocument} className="space-y-4">
            <BusinessSelect label="Vincular a" name="entity" defaultValue="GENERAL">
              <option value="GENERAL">Sem vínculo</option>
              {customers.length ? <optgroup label="Clientes">{customers.map((customer) => <option key={customer.id} value={`CUSTOMER:${customer.id}`}>{customer.name}</option>)}</optgroup> : null}
              {quotes.length ? <optgroup label="Orçamentos">{quotes.map((quote) => <option key={quote.id} value={`QUOTE:${quote.id}`}>#{quote.number} · {quote.customer.name}</option>)}</optgroup> : null}
              {serviceOrders.length ? <optgroup label="Ordens de serviço">{serviceOrders.map((order) => <option key={order.id} value={`SERVICE_ORDER:${order.id}`}>#{order.number} · {order.customer.name}</option>)}</optgroup> : null}
            </BusinessSelect>
            <label className="block space-y-1.5 text-sm font-medium text-slate-700"><span>Arquivo</span><input accept=".pdf,.jpg,.jpeg,.png,.webp,application/pdf,image/jpeg,image/png,image/webp" className="block min-h-11 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs file:mr-3 file:rounded-full file:border-0 file:bg-emerald-950 file:px-3 file:py-2 file:text-xs file:font-semibold file:text-white" name="document" required type="file" /></label>
            <Button className="w-full" type="submit"><Upload className="size-4" /> Enviar arquivo</Button>
          </form>}
        </BusinessCard> : null}
      </div>
    </BusinessShell>
  );
}

function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1).replace(".", ",")} MB`;
}
