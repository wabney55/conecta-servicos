import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, BriefcaseBusiness, MapPin, Search, SlidersHorizontal, UserRound } from "lucide-react";
import { prisma } from "@/lib/prisma";

export const metadata: Metadata = { title: "Encontrar profissionais" };

export default async function ProfessionalsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; cidade?: string; categoria?: string }>;
}) {
  const query = await searchParams;
  const term = query.q?.trim().slice(0, 100) ?? "";
  const city = query.cidade?.trim().slice(0, 80) ?? "";
  const category = query.categoria?.trim().slice(0, 100) ?? "";

  const [categories, providers] = await Promise.all([
    prisma.serviceCategory.findMany({ where: { isActive: true, parentId: null }, orderBy: { sortOrder: "asc" }, select: { id: true, name: true, slug: true } }),
    prisma.providerProfile.findMany({
      where: {
        isPublished: true,
        tenant: { is: { status: "ACTIVE" } },
        ...(term ? {
          OR: [
            { displayName: { contains: term, mode: "insensitive" } },
            { bio: { contains: term, mode: "insensitive" } },
            { categories: { some: { category: { name: { contains: term, mode: "insensitive" } } } } },
          ],
        } : {}),
        ...(city ? { cities: { some: { city: { name: { contains: city, mode: "insensitive" } } } } } : {}),
        ...(category ? { categories: { some: { category: { slug: category } } } } : {}),
      },
      include: {
        categories: { include: { category: { select: { name: true } } } },
        cities: { include: { city: { include: { state: { select: { code: true } } } } } },
      },
      orderBy: { displayName: "asc" },
      take: 30,
    }),
  ]);

  return (
    <main className="min-h-screen bg-[#f7f8f5]">
      <header className="border-b border-slate-200/80 bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-5 py-4 sm:px-8 lg:px-10">
          <Link className="flex items-center gap-2 text-base font-bold tracking-tight text-emerald-950" href="/">Conecta<span className="text-emerald-700">Serviços</span></Link>
          <Link className="rounded-full bg-emerald-950 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-900" href="/criar-conta">Anunciar meu serviço</Link>
        </div>
      </header>
      <div className="mx-auto max-w-7xl px-5 py-9 sm:px-8 sm:py-12 lg:px-10">
        <div className="max-w-2xl"><p className="text-sm font-semibold text-emerald-800">Marketplace</p><h1 className="mt-2 text-3xl font-semibold tracking-[-0.045em] text-emerald-950 sm:text-4xl">Encontre o profissional certo para o que você precisa.</h1><p className="mt-3 text-sm leading-6 text-slate-600">Pesquise por serviço e cidade. Você pode entrar em contato direto com o profissional.</p></div>
        <form action="/profissionais" className="mt-7 grid gap-3 rounded-[1.5rem] border border-slate-200 bg-white p-4 shadow-sm sm:grid-cols-[1fr_1fr_14rem_auto] sm:items-center sm:p-5">
          <label className="relative"><span className="sr-only">Serviço ou profissional</span><Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" /><input className="h-11 w-full rounded-xl border border-slate-200 pl-9 pr-3 text-sm outline-none focus:border-emerald-800" name="q" placeholder="Serviço ou profissional" defaultValue={term} /></label>
          <label className="relative"><span className="sr-only">Cidade</span><MapPin className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" /><input className="h-11 w-full rounded-xl border border-slate-200 pl-9 pr-3 text-sm outline-none focus:border-emerald-800" name="cidade" placeholder="Cidade" defaultValue={city} /></label>
          <label className="relative"><span className="sr-only">Categoria</span><SlidersHorizontal className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" /><select className="h-11 w-full rounded-xl border border-slate-200 bg-white pl-9 pr-3 text-sm text-slate-700 outline-none focus:border-emerald-800" name="categoria" defaultValue={category}><option value="">Todas as categorias</option>{categories.map((item) => <option key={item.id} value={item.slug}>{item.name}</option>)}</select></label>
          <button className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-emerald-950 px-5 text-sm font-semibold text-white hover:bg-emerald-900" type="submit">Buscar <ArrowRight className="size-4" /></button>
        </form>

        <div className="mt-8 flex items-center justify-between gap-4"><h2 className="text-lg font-semibold text-emerald-950">{providers.length ? `${providers.length}${providers.length === 30 ? "+" : ""} profissionais` : "Profissionais"}</h2>{term || city || category ? <Link className="text-xs font-semibold text-emerald-800 hover:underline" href="/profissionais">Limpar filtros</Link> : null}</div>
        {providers.length ? (
          <div className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {providers.map((provider) => <ProviderCard key={provider.id} provider={provider} />)}
          </div>
        ) : (
          <div className="mt-4 rounded-[1.5rem] border border-dashed border-slate-300 bg-white px-6 py-14 text-center">
            <span className="mx-auto flex size-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-500"><UserRound className="size-5" /></span>
            <h2 className="mt-4 text-lg font-semibold text-slate-900">Nenhum perfil publicado com esses filtros</h2>
            <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-slate-600">Tente mudar o serviço ou a cidade. Profissionais podem criar uma conta gratuita e publicar seus perfis por aqui.</p>
            <Link className="mt-5 inline-flex items-center gap-2 rounded-full bg-emerald-950 px-5 py-3 text-sm font-semibold text-white hover:bg-emerald-900" href="/criar-conta">Sou profissional <ArrowRight className="size-4" /></Link>
          </div>
        )}
      </div>
    </main>
  );
}

function ProviderCard({ provider }: { provider: Awaited<ReturnType<typeof prisma.providerProfile.findMany>>[number] & { categories: { category: { name: string } }[]; cities: { city: { name: string; state: { code: string } } }[] } }) {
  return (
    <Link className="group rounded-[1.5rem] border border-slate-200 bg-white p-5 transition hover:-translate-y-0.5 hover:border-emerald-900/20 hover:shadow-lg hover:shadow-emerald-950/[0.05]" href={`/profissional/${provider.slug}`}>
      <div className="flex items-start gap-3">
        <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-[#e9f4d7] text-emerald-950"><BriefcaseBusiness className="size-5" /></span>
        <div className="min-w-0"><h3 className="truncate font-semibold text-emerald-950 group-hover:text-emerald-700">{provider.displayName}</h3><p className="mt-1 flex items-center gap-1.5 text-xs text-slate-500"><MapPin className="size-3.5" />{provider.cities.map((item) => `${item.city.name} - ${item.city.state.code}`).join(", ")}</p></div>
      </div>
      <p className="mt-4 line-clamp-3 min-h-[4.5rem] text-sm leading-6 text-slate-600">{provider.bio || "Profissional disponível para novos serviços."}</p>
      <div className="mt-4 flex flex-wrap gap-2">{provider.categories.slice(0, 3).map(({ category }) => <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-medium text-slate-600" key={category.name}>{category.name}</span>)}</div>
      <span className="mt-5 inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-800">Ver perfil <ArrowRight className="size-3.5 transition group-hover:translate-x-0.5" /></span>
    </Link>
  );
}
