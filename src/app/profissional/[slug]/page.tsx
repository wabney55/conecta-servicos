import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { notFound } from "next/navigation";
import { ArrowLeft, BriefcaseBusiness, MapPin, ShieldCheck } from "lucide-react";
import { ContactLink } from "@/components/marketplace/contact-link";
import { ProfileViewPing } from "@/components/marketplace/profile-view-ping";
import { hasModuleAccess } from "@/lib/monetization/access";
import { prisma } from "@/lib/prisma";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const profile = await prisma.providerProfile.findFirst({
    where: { slug, isPublished: true, tenant: { is: { status: "ACTIVE" } } },
    select: { displayName: true, bio: true },
  });
  return profile ? { title: profile.displayName, description: profile.bio || `Conheça o perfil de ${profile.displayName}.` } : { title: "Profissional" };
}

export default async function PublicProviderPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const profile = await prisma.providerProfile.findFirst({
    where: { slug, isPublished: true, tenant: { is: { status: "ACTIVE" } } },
    include: {
      categories: { include: { category: { select: { id: true, name: true } } } },
      cities: { include: { city: { include: { state: { select: { code: true, name: true } } } } } },
      images: { orderBy: [{ type: "asc" }, { sortOrder: "asc" }] },
    },
  });
  if (!profile) notFound();
  const showReviews = await hasModuleAccess(profile.tenantId, "reviews");
  const profileImage = profile.images.find((image) => image.type === "PROFILE");
  const coverImage = profile.images.find((image) => image.type === "COVER");
  const portfolio = profile.images.filter((image) => image.type === "PORTFOLIO");
  const [publicReviews, reviewStats] = await Promise.all([
    showReviews ? prisma.review.findMany({ where: { tenantId: profile.tenantId, isPublished: true }, orderBy: { submittedAt: "desc" }, take: 8 }) : Promise.resolve([]),
    showReviews ? prisma.review.aggregate({ where: { tenantId: profile.tenantId, isPublished: true }, _avg: { rating: true }, _count: { _all: true } }) : Promise.resolve(null),
  ]);

  return (
    <main className="min-h-screen bg-[#f7f8f5]">
      <ProfileViewPing slug={profile.slug} />
      <header className="border-b border-slate-200/80 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-4 sm:px-8">
          <Link className="inline-flex items-center gap-2 text-sm font-semibold text-slate-600 hover:text-emerald-950" href="/profissionais"><ArrowLeft className="size-4" /> Voltar à busca</Link>
          <Link className="text-sm font-bold tracking-tight text-emerald-950" href="/">Conecta<span className="text-emerald-700">Serviços</span></Link>
        </div>
      </header>

      <div className="mx-auto max-w-6xl px-5 py-8 sm:px-8 sm:py-12">
        <section className="overflow-hidden rounded-[2rem] border border-slate-200 bg-white">
          <div className="relative h-32 overflow-hidden bg-[radial-gradient(circle_at_80%_20%,rgba(196,242,118,.8),transparent_28%),linear-gradient(120deg,#073b32,#0e5b46)] sm:h-44">{coverImage ? <><Image alt="Capa do perfil" className="object-cover" fill priority src={`/api/profile-images/${profile.slug}/${coverImage.id}`} unoptimized /><div className="absolute inset-0 bg-emerald-950/15" /></> : null}</div>
          <div className="px-5 pb-7 sm:px-9 sm:pb-9">
            <div className="-mt-10 flex flex-col justify-between gap-5 sm:-mt-12 sm:flex-row sm:items-end">
              <div className="flex items-end gap-4">
                <span className="flex size-20 items-center justify-center overflow-hidden rounded-[1.5rem] border-4 border-white bg-[#e9f4d7] text-emerald-950 shadow-sm sm:size-24">{profileImage ? <Image alt={`Foto de ${profile.displayName}`} className="size-full object-cover" height={96} src={`/api/profile-images/${profile.slug}/${profileImage.id}`} unoptimized width={96} /> : <BriefcaseBusiness className="size-8" />}</span>
                <div className="pb-1"><p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.12em] text-emerald-800"><ShieldCheck className="size-3.5" /> Perfil profissional</p><h1 className="mt-1 text-2xl font-semibold tracking-[-0.04em] text-emerald-950 sm:text-3xl">{profile.displayName}</h1></div>
              </div>
              {profile.whatsapp ? <ContactLink slug={profile.slug} whatsapp={profile.whatsapp} /> : null}
            </div>

            <div className="mt-9 grid gap-8 lg:grid-cols-[1fr_18rem]">
              <div>
                <section><h2 className="text-sm font-semibold text-emerald-950">Sobre o profissional</h2><p className="mt-3 whitespace-pre-wrap text-sm leading-7 text-slate-600">{profile.bio || "Este profissional ainda não adicionou uma descrição."}</p></section>
                <section className="mt-8"><h2 className="text-sm font-semibold text-emerald-950">Serviços</h2><div className="mt-3 flex flex-wrap gap-2">{profile.categories.map(({ category }) => <span className="rounded-full bg-[#eef5e5] px-3 py-1.5 text-xs font-semibold text-emerald-900" key={category.id}>{category.name}</span>)}</div></section>
                <section className="mt-8"><h2 className="text-sm font-semibold text-emerald-950">Regiões atendidas</h2><div className="mt-3 flex flex-wrap gap-2">{profile.cities.map(({ city }) => <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-3 py-1.5 text-xs font-medium text-slate-700" key={city.id}><MapPin className="size-3.5 text-emerald-800" />{city.name} - {city.state.code}</span>)}</div></section>
                {showReviews ? <section className="mt-8"><div className="flex flex-wrap items-baseline gap-x-3 gap-y-1"><h2 className="text-sm font-semibold text-emerald-950">Avaliações de clientes</h2>{reviewStats?._count._all ? <p className="text-sm text-amber-700"><span className="font-bold">★ {reviewStats._avg.rating?.toFixed(1)}</span><span className="ml-2 text-xs text-slate-500">{reviewStats._count._all} avaliação(ões)</span></p> : null}</div><div className="mt-3 space-y-3">{publicReviews.length ? publicReviews.map((review) => <article className="rounded-xl border border-slate-200 bg-white p-4" key={review.id}><div className="flex items-center justify-between gap-3"><p className="text-sm font-semibold text-emerald-950">Cliente verificado</p><span aria-label={`${review.rating} de 5 estrelas`} className="text-sm font-bold text-amber-700">{"★".repeat(review.rating)}{"☆".repeat(5 - review.rating)}</span></div>{review.comment ? <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-slate-600">{review.comment}</p> : null}</article>) : <p className="text-sm text-slate-500">Ainda não há avaliações publicadas.</p>}</div></section> : null}
                {portfolio.length ? <section className="mt-8"><h2 className="text-sm font-semibold text-emerald-950">Fotos dos trabalhos</h2><div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">{portfolio.map((image) => <figure className="overflow-hidden rounded-xl border border-slate-200 bg-white" key={image.id}><Image alt={image.caption || `Trabalho realizado por ${profile.displayName}`} className="aspect-[4/3] w-full object-cover" height={270} src={`/api/profile-images/${profile.slug}/${image.id}`} unoptimized width={360} />{image.caption ? <figcaption className="px-3 py-2 text-xs text-slate-600">{image.caption}</figcaption> : null}</figure>)}</div></section> : null}
              </div>
              <aside className="h-fit rounded-2xl bg-[#f5f7f2] p-5">
                <h2 className="text-sm font-semibold text-emerald-950">Fale diretamente</h2>
                <p className="mt-2 text-xs leading-5 text-slate-600">Entre em contato para conversar sobre o serviço e combinar os próximos passos.</p>
                {profile.whatsapp ? <div className="mt-4"><ContactLink slug={profile.slug} whatsapp={profile.whatsapp} /></div> : <p className="mt-4 rounded-xl bg-white px-3 py-2.5 text-xs text-slate-500">Este profissional ainda não informou um WhatsApp.</p>}
                {profile.phone ? <p className="mt-3 text-xs text-slate-500">Telefone: <span className="font-medium text-slate-700">{profile.phone}</span></p> : null}
              </aside>
            </div>
          </div>
        </section>
        <p className="mx-auto mt-5 max-w-3xl text-center text-[11px] leading-5 text-slate-400">A Conecta Serviços aproxima clientes e profissionais. Combine valores e condições diretamente com o prestador.</p>
      </div>
    </main>
  );
}
