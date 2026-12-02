import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Star } from "lucide-react";
import { hasModuleAccess } from "@/lib/monetization/access";
import { prisma } from "@/lib/prisma";
import { submitReview } from "./actions";

export const metadata: Metadata = { title: "Avaliar atendimento", robots: { index: false, follow: false } };

export default async function SubmitReviewPage({ params, searchParams }: { params: Promise<{ token: string }>; searchParams: Promise<{ enviado?: string; erro?: string }> }) {
  const [{ token }, query] = await Promise.all([params, searchParams]);
  const order = await prisma.serviceOrder.findFirst({
    where: { reviewToken: token, status: "COMPLETED", tenant: { status: "ACTIVE" } },
    select: {
      id: true,
      tenantId: true,
      number: true,
      review: { select: { id: true } },
      tenant: { select: { providerProfile: { select: { displayName: true } } } },
    },
  });
  if (!order || !(await hasModuleAccess(order.tenantId, "reviews"))) notFound();

  const done = Boolean(query.enviado || order.review);
  return (
    <main className="min-h-screen bg-[#f4f6f2] px-5 py-12">
      <section className="mx-auto max-w-xl rounded-[1.75rem] border border-slate-200 bg-white p-6 shadow-sm sm:p-9">
        <Link className="text-sm font-bold tracking-tight text-emerald-950" href="/">Conecta<span className="text-emerald-700">Serviços</span></Link>
        {done ? <div className="mt-8"><span className="flex size-12 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-800"><Star className="size-6 fill-current" /></span><h1 className="mt-5 text-2xl font-semibold text-emerald-950">Obrigado pela sua avaliação</h1><p className="mt-2 text-sm leading-6 text-slate-600">Sua opinião foi recebida e será revisada pelo profissional antes de aparecer no perfil público.</p></div> : <>
          {query.erro ? <p className="mt-6 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-800">Não foi possível registrar sua avaliação. Confira a nota e tente novamente.</p> : null}
          <p className="mt-8 text-sm font-medium text-emerald-800">Ordem de serviço #{order.number}</p>
          <h1 className="mt-1 text-2xl font-semibold text-emerald-950">Como foi o atendimento?</h1>
          <p className="mt-2 text-sm leading-6 text-slate-600">Avalie o serviço de {order.tenant.providerProfile?.displayName ?? "seu profissional"}. Sua avaliação será enviada para revisão antes da publicação.</p>
          <form action={submitReview} className="mt-6 space-y-4">
            <input name="token" type="hidden" value={token} />
            <label className="block space-y-1.5 text-sm font-medium text-slate-700"><span>Nota</span><select className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm" defaultValue="5" name="rating" required><option value="5">5 estrelas — Excelente</option><option value="4">4 estrelas — Muito bom</option><option value="3">3 estrelas — Bom</option><option value="2">2 estrelas — Regular</option><option value="1">1 estrela — Precisa melhorar</option></select></label>
            <label className="block space-y-1.5 text-sm font-medium text-slate-700"><span>Comentário (opcional)</span><textarea className="min-h-28 w-full rounded-xl border border-slate-200 p-3 text-sm" maxLength={1500} name="comment" placeholder="Conte como foi sua experiência." /></label>
            <button className="inline-flex min-h-11 w-full items-center justify-center rounded-full bg-emerald-950 px-5 text-sm font-semibold text-white hover:bg-emerald-900" type="submit">Enviar avaliação</button>
          </form>
        </>}
        <p className="mt-7 text-center text-[11px] leading-5 text-slate-400">Uma avaliação por ordem de serviço concluída.</p>
      </section>
    </main>
  );
}
