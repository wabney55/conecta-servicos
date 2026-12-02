import type { Metadata } from "next";
import { Check, Star, X } from "lucide-react";
import { BusinessCard, BusinessShell } from "@/components/business/business-shell";
import { hasPermission } from "@/lib/permissions/service";
import { prisma } from "@/lib/prisma";
import { requireBusinessAccess } from "@/lib/tenant/business-access";
import { setReviewPublished } from "./actions";

export const metadata: Metadata = { title: "Avaliações" };

export default async function ReviewsPage({ searchParams }: { searchParams: Promise<{ atualizado?: string; erro?: string }> }) {
  const context = await requireBusinessAccess("reviews", "reviews.view");
  const query = await searchParams;
  const canManage = await hasPermission(context, "reviews.manage");
  const [reviews, counts] = await Promise.all([
    prisma.review.findMany({ where: { tenantId: context.tenant.id }, include: { serviceOrder: { select: { number: true, customer: { select: { name: true } } } } }, orderBy: { submittedAt: "desc" }, take: 100 }),
    prisma.review.groupBy({ by: ["isPublished"], where: { tenantId: context.tenant.id }, _count: { _all: true } }),
  ]);
  const pendingCount = counts.find((item) => !item.isPublished)?._count._all ?? 0;
  const publishedCount = counts.find((item) => item.isPublished)?._count._all ?? 0;

  return (
    <BusinessShell title="Avaliações" description="Revise opiniões enviadas por clientes de ordens de serviço concluídas antes de exibi-las no seu perfil.">
      {query.atualizado ? <p className="mb-5 rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-800">Avaliação atualizada.</p> : null}
      {query.erro ? <p className="mb-5 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-800">Não foi possível localizar essa avaliação.</p> : null}
      <div className="mb-5 grid gap-4 sm:grid-cols-2"><div className="rounded-2xl border border-slate-200 bg-white p-5"><p className="text-xs font-medium text-slate-500">Aguardando revisão</p><p className="mt-2 text-3xl font-semibold text-emerald-950">{pendingCount}</p></div><div className="rounded-2xl border border-slate-200 bg-white p-5"><p className="text-xs font-medium text-slate-500">Publicadas no perfil</p><p className="mt-2 text-3xl font-semibold text-emerald-950">{publishedCount}</p></div></div>
      <BusinessCard title="Opiniões recebidas">
        <div className="space-y-3">{reviews.length ? reviews.map((review) => <article className="rounded-xl border border-slate-200 p-4" key={review.id}>
          <div className="flex flex-wrap items-start justify-between gap-3"><div><p className="font-semibold text-emerald-950">{review.serviceOrder.customer.name}</p><p className="mt-1 text-xs text-slate-500">Ordem #{review.serviceOrder.number} · {review.submittedAt.toLocaleDateString("pt-BR")}</p></div><span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-800"><Star className="size-3.5 fill-current" />{review.rating}/5</span></div>
          <p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-slate-700">{review.comment || "Sem comentário."}</p>
          {canManage ? <form action={setReviewPublished} className="mt-4"><input name="id" type="hidden" value={review.id} /><input name="published" type="hidden" value={String(!review.isPublished)} /><button className={`inline-flex min-h-9 items-center gap-2 rounded-full border px-3 text-xs font-semibold ${review.isPublished ? "border-slate-200 text-slate-600 hover:bg-slate-50" : "border-emerald-900 bg-emerald-950 text-white hover:bg-emerald-900"}`} type="submit">{review.isPublished ? <><X className="size-3.5" /> Ocultar do perfil</> : <><Check className="size-3.5" /> Aprovar e publicar</>}</button></form> : <p className="mt-3 text-xs font-medium text-slate-500">{review.isPublished ? "Publicada" : "Aguardando revisão"}</p>}
        </article>) : <div className="rounded-xl border border-dashed border-slate-300 px-5 py-10 text-center"><Star className="mx-auto size-7 text-slate-400" /><p className="mt-3 text-sm font-medium text-slate-700">Nenhuma avaliação recebida</p><p className="mt-1 text-xs text-slate-500">Conclua uma ordem e convide o cliente a avaliar o atendimento.</p></div>}</div>
      </BusinessCard>
    </BusinessShell>
  );
}
