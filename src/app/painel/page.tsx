import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowRight, Eye, HeartHandshake, MessageCircle, UserRound } from "lucide-react";
import { getTenantContext } from "@/lib/auth/session";
import { hasPermission } from "@/lib/permissions/service";
import { prisma } from "@/lib/prisma";

export const metadata: Metadata = { title: "Início" };

export default async function DashboardPage() {
  const context = await getTenantContext();
  if (!context) redirect("/entrar");
  const canViewProfile = await hasPermission(context, "profile.view");
  const profile = canViewProfile ? await prisma.providerProfile.findUnique({
    where: { tenantId: context.tenant.id },
    select: { slug: true, displayName: true, isPublished: true, profileViews: true, contactClicks: true, whatsapp: true, _count: { select: { categories: true, cities: true } } },
  }) : null;
  const profileReady = Boolean(profile && profile.whatsapp && profile._count.categories && profile._count.cities);

  return (
    <main className="min-h-screen bg-[#f4f6f2] px-5 py-8 sm:px-8 lg:px-10">
      <div className="mx-auto max-w-6xl">
        <p className="text-sm font-medium text-emerald-800">Início</p>
        <h1 className="mt-1 text-3xl font-semibold tracking-tight text-emerald-950">Olá, {context.user.name.split(" ")[0]}.</h1>
        <p className="mt-2 text-sm text-slate-600">Acesse uma ferramenta pelo menu ou continue preparando seu perfil.</p>

        {profile ? <section className="mt-7 overflow-hidden rounded-[1.75rem] border border-slate-200 bg-white">
          <div className="flex flex-col gap-5 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-7">
            <div className="flex items-start gap-4"><span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-[#e9f4d7] text-emerald-950"><UserRound className="size-6" /></span><div><div className="flex flex-wrap items-center gap-2"><h2 className="text-lg font-semibold text-emerald-950">Seu perfil: {profile.displayName}</h2><span className={`rounded-full px-2.5 py-1 text-[10px] font-semibold ${profile.isPublished ? "bg-emerald-50 text-emerald-800" : "bg-amber-50 text-amber-800"}`}>{profile.isPublished ? "Visível no marketplace" : "Ainda não publicado"}</span></div><p className="mt-1 text-sm text-slate-600">{profile.isPublished ? "Seu perfil está disponível para clientes." : profileReady ? "Seu perfil está pronto para publicar." : "Adicione as informações que faltam para publicar."}</p></div></div>
            <Link className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-full bg-emerald-950 px-5 text-sm font-semibold text-white hover:bg-emerald-900" href="/painel/perfil">{profile.isPublished ? "Editar meu perfil" : "Completar meu perfil"}<ArrowRight className="size-4" /></Link>
          </div>
          {profile.isPublished ? <div className="grid grid-cols-2 border-t border-slate-100 sm:grid-cols-3"><Metric icon={<Eye className="size-4" />} label="Visualizações" value={profile.profileViews.toLocaleString("pt-BR")} /><Metric icon={<MessageCircle className="size-4" />} label="Contatos" value={profile.contactClicks.toLocaleString("pt-BR")} /><Link className="col-span-2 flex items-center justify-center gap-2 border-t border-slate-100 px-4 py-3 text-xs font-semibold text-emerald-800 hover:bg-slate-50 sm:col-span-1 sm:border-l sm:border-t-0" href={`/profissional/${profile.slug}`} target="_blank">Ver perfil público <ArrowRight className="size-3.5" /></Link></div> : null}
        </section> : null}

        <section className="mt-7"><div className="flex items-end justify-between gap-3"><div><p className="text-xs font-bold uppercase tracking-[0.13em] text-emerald-800">Atalhos</p><h2 className="mt-1 text-xl font-semibold text-emerald-950">O que você quer fazer?</h2></div><Link className="hidden text-sm font-semibold text-emerald-800 hover:underline sm:inline-flex" href="/painel/gestao">Ver todas as ferramentas</Link></div>
          <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            <QuickAction href="/painel/perfil" title="Editar perfil profissional" description="Atualize seus serviços, cidades e fotos." icon={<UserRound className="size-5" />} />
            <QuickAction href="/profissionais" title="Buscar um profissional" description="Veja como os clientes encontram serviços." icon={<HeartHandshake className="size-5" />} />
            <QuickAction href="/painel/modulos" title="Meus módulos" description="Confira o que está liberado e como ativar mais ferramentas." icon={<ArrowRight className="size-5" />} />
          </div>
        </section>
        <Link className="mt-5 inline-flex text-sm font-semibold text-emerald-800 hover:underline sm:hidden" href="/painel/gestao">Ver todas as ferramentas →</Link>
      </div>
    </main>
  );
}

function Metric({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return <div className="border-r border-slate-100 px-5 py-4 last:border-0"><span className="flex items-center gap-2 text-xs font-medium text-slate-500">{icon}{label}</span><p className="mt-1 text-xl font-semibold text-emerald-950">{value}</p></div>;
}

function QuickAction({ href, title, description, icon }: { href: string; title: string; description: string; icon: React.ReactNode }) {
  return <Link className="flex items-start gap-3 rounded-2xl border border-slate-200 bg-white p-4 transition hover:border-emerald-900/20 hover:shadow-sm" href={href}><span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-[#e9f4d7] text-emerald-950">{icon}</span><span className="flex-1"><span className="block text-sm font-semibold text-emerald-950">{title}</span><span className="mt-1 block text-xs leading-5 text-slate-500">{description}</span></span><ArrowRight className="mt-1 size-4 shrink-0 text-slate-400" /></Link>;
}
