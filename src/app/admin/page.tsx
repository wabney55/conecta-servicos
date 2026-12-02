import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowRight, BadgeCheck, Layers3, SlidersHorizontal, Store } from "lucide-react";
import { getTenantContext } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";

export const metadata: Metadata = { title: "Administração da plataforma" };

export default async function AdminHomePage() {
  const context = await getTenantContext();
  if (!context) redirect("/entrar");
  if (!context.user.isPlatformAdmin) notFound();

  await prisma.auditLog.create({
    data: {
      actorUserId: context.user.id,
      action: "PLATFORM_ADMIN_CONSOLE_VIEWED",
      entity: "AdminConsole",
    },
  });

  const [moduleCount, activeModules, activePlans] = await Promise.all([
    prisma.platformModule.count(),
    prisma.platformModule.count({ where: { isActive: true, implementationReady: true } }),
    prisma.plan.count({ where: { isActive: true } }),
  ]);

  return (
    <main className="min-h-screen bg-[#f4f6f2]">
      <header className="border-b border-slate-200/80 bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-5 py-4 sm:px-8 lg:px-10">
          <span className="text-base font-bold tracking-tight text-emerald-950">Conecta<span className="text-emerald-700">Serviços</span> <span className="ml-2 text-xs font-medium text-slate-400">Admin</span></span>
          <Link className="text-sm font-semibold text-slate-600 hover:text-emerald-950" href="/painel">Voltar ao meu espaço</Link>
        </div>
      </header>
      <div className="mx-auto max-w-7xl px-5 py-10 sm:px-8 lg:px-10">
        <div><p className="text-sm font-medium text-emerald-800">Controle da plataforma</p><h1 className="mt-1 text-3xl font-semibold tracking-[-0.045em] text-emerald-950">Olá, {context.user.name.split(" ")[0]}.</h1><p className="mt-2 text-sm text-slate-600">Escolha uma área no menu lateral para configurar a plataforma.</p></div>
        <div className="mt-7 grid gap-4 sm:grid-cols-3"><AdminStat label="Módulos cadastrados" value={moduleCount} /><AdminStat label="Módulos liberados" value={activeModules} /><AdminStat label="Planos ativos" value={activePlans} /></div>
        <section className="mt-7 grid gap-4 md:grid-cols-2">
          <AdminCard href="/admin/modulos" title="Módulos" description="Configure disponibilidade, preços, testes, limites e liberações." icon={<Layers3 className="size-5" />} action="Abrir módulos" />
          <AdminCard href="/admin/planos" title="Planos" description="Escolha quais ferramentas e limites entram em cada plano." icon={<BadgeCheck className="size-5" />} action="Abrir planos" />
          <AdminCard href="/admin/limites" title="Limites por cliente" description="Aumente o limite de categorias para uma organização e acompanhe o histórico." icon={<SlidersHorizontal className="size-5" />} action="Ajustar limite" />
          <AdminCard href="/profissionais" title="Marketplace" description="Veja a área pública onde os clientes encontram prestadores." icon={<Store className="size-5" />} action="Ver marketplace" />
          <AdminCard href="/painel" title="Meu espaço de prestador" description="Acesse o painel da sua própria organização." icon={<ArrowRight className="size-5" />} action="Ir ao meu espaço" />
        </section>
      </div>
    </main>
  );
}

function AdminStat({ label, value }: { label: string; value: number }) {
  return <div className="rounded-2xl border border-slate-200 bg-white p-5"><p className="text-xs font-medium text-slate-500">{label}</p><p className="mt-2 text-3xl font-semibold text-emerald-950">{value.toLocaleString("pt-BR")}</p></div>;
}

function AdminCard({ href, title, description, icon, action }: { href: string; title: string; description: string; icon: React.ReactNode; action: string }) {
  return <Link className="rounded-[1.5rem] border border-slate-200 bg-white p-5 transition hover:border-emerald-900/20 hover:shadow-sm" href={href}><span className="flex size-11 items-center justify-center rounded-2xl bg-[#e9f4d7] text-emerald-950">{icon}</span><h2 className="mt-4 text-lg font-semibold text-emerald-950">{title}</h2><p className="mt-1 text-sm leading-6 text-slate-600">{description}</p><span className="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-emerald-800">{action}<ArrowRight className="size-4" /></span></Link>;
}
