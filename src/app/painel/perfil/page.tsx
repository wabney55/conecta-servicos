import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft, Camera, Globe2, ImagePlus, MapPin, Save, Trash2, UserRound } from "lucide-react";
import { getTenantContext } from "@/lib/auth/session";
import { hasPermission } from "@/lib/permissions/service";
import { resolveUsageLimit } from "@/lib/monetization/access";
import { prisma } from "@/lib/prisma";
import { CategorySelector } from "@/components/profile/category-selector";
import { ProfileBlobUpload } from "@/components/provider/profile-blob-upload";
import { saveProviderProfile } from "./actions";
import { deleteProfileImage, uploadProfileImage } from "./images.actions";

export const metadata: Metadata = { title: "Perfil profissional" };

export default async function ProviderProfilePage({
  searchParams,
}: {
  searchParams: Promise<{ salvo?: string; erro?: string; imagem?: string; foto?: string }>;
}) {
  const context = await getTenantContext();
  if (!context) redirect("/entrar");
  if (!(await hasPermission(context, "profile.view"))) notFound();
  const canEdit = await hasPermission(context, "profile.manage");
  const [profile, categories, query, categoryLimit, cityLimit, photoLimit] = await Promise.all([
    prisma.providerProfile.findUnique({
      where: { tenantId: context.tenant.id },
      include: { categories: { select: { categoryId: true } }, cities: { include: { city: { include: { state: true } } } }, images: { orderBy: [{ type: "asc" }, { sortOrder: "asc" }] } },
    }),
    prisma.serviceCategory.findMany({ where: { isActive: true, parentId: null }, orderBy: { sortOrder: "asc" }, select: { id: true, name: true } }),
    searchParams,
    resolveUsageLimit(context.tenant.id, "categories"),
    resolveUsageLimit(context.tenant.id, "cities"),
    resolveUsageLimit(context.tenant.id, "photos"),
  ]);
  if (!profile) notFound();

  const selectedCategoryIds = profile.categories.map((item) => item.categoryId);
  const citiesText = profile.cities.map((item) => `${item.city.name} - ${item.city.state.code}`).join(", ");
  const errorMessages: Record<string, string> = {
    dados: "Confira os dados do perfil.",
    categorias: "Escolha categorias disponíveis e evite duplicá-las.",
    "limite-categorias": `Seu plano permite até ${categoryLimit.value} categorias.`,
    cidades: "Informe as cidades no formato Cidade - UF, separadas por vírgula.",
    "limite-cidades": `Seu plano permite até ${cityLimit.value} cidades atendidas.`,
    publicacao: "Para publicar, informe ao menos uma categoria, uma cidade e um WhatsApp.",
    estado: "Uma das siglas de estado não foi encontrada.",
    perfil: "Perfil profissional indisponível.",
    arquivo: "Escolha uma imagem antes de enviar.",
    formato: "Use uma imagem JPG, PNG ou WEBP válida.",
    tamanho: "Cada imagem pode ter até 5 MB.",
    limite: `Seu limite atual é de ${photoLimit.value} fotos no portfólio.`,
    salvar: "Não foi possível salvar a imagem. Tente novamente.",
    imagem: "Esta imagem não está mais disponível.",
    armazenamento: "O armazenamento de imagens ainda não foi configurado para esta hospedagem.",
  };

  return (
    <main className="min-h-screen bg-[#f4f6f2]">
      <header className="border-b border-slate-200/80 bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-5 py-4 sm:px-8 lg:px-10">
          <Link className="inline-flex items-center gap-2 text-sm font-semibold text-slate-600 hover:text-emerald-950" href="/painel"><ArrowLeft className="size-4" /> Voltar ao painel</Link>
          <span className="hidden text-sm font-medium text-slate-500 sm:block">{context.tenant.name}</span>
        </div>
      </header>

      <div className="mx-auto max-w-5xl px-5 py-9 sm:px-8 sm:py-12 lg:px-10">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div className="flex items-start gap-4">
            <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-emerald-950 text-[#c4f276]"><UserRound className="size-5" /></span>
            <div><p className="text-sm font-medium text-emerald-800">Marketplace</p><h1 className="mt-1 text-3xl font-semibold tracking-[-0.045em] text-emerald-950">Perfil profissional</h1><p className="mt-2 text-sm text-slate-600">Conte o que você faz e onde atende.</p></div>
          </div>
          {profile.isPublished ? <Link className="inline-flex w-fit items-center gap-2 rounded-full border border-emerald-900/10 bg-white px-4 py-2.5 text-xs font-semibold text-emerald-900 hover:bg-emerald-50" href={`/profissional/${profile.slug}`}><Globe2 className="size-4" /> Ver perfil público</Link> : null}
        </div>

        {query.salvo ? <p className="mt-5 rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-800">Perfil salvo.</p> : null}
        {query.erro ? <p className="mt-5 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{errorMessages[query.erro] ?? "Não foi possível salvar o perfil."}</p> : null}
        {query.imagem ? <p className="mt-5 rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{query.imagem === "removida" ? "Imagem removida." : "Imagem atualizada."}</p> : null}
        {query.foto ? <p className="mt-5 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{errorMessages[query.foto] ?? "Não foi possível salvar a imagem."}</p> : null}

        {canEdit ? (
          <form action={saveProviderProfile} className="mt-7 space-y-5">
            <section className="rounded-[1.75rem] border border-slate-200 bg-white p-5 sm:p-7">
              <h2 className="text-lg font-semibold text-emerald-950">Apresentação</h2>
              <p className="mt-1 text-sm text-slate-600">Este perfil pertence a {context.tenant.name}.</p>
              <div className="mt-5 grid gap-4">
                <label className="block space-y-1.5 text-sm font-medium text-slate-700"><span>Nome público</span><input className="h-12 w-full rounded-xl border border-slate-200 px-3.5 text-sm outline-none focus:border-emerald-800 focus:ring-4 focus:ring-emerald-900/10" maxLength={120} minLength={2} name="displayName" required defaultValue={profile.displayName} /></label>
                <label className="block space-y-1.5 text-sm font-medium text-slate-700"><span>Sobre seu trabalho</span><textarea className="min-h-32 w-full resize-y rounded-xl border border-slate-200 px-3.5 py-3 text-sm outline-none focus:border-emerald-800 focus:ring-4 focus:ring-emerald-900/10" maxLength={600} name="bio" placeholder="Conte sua experiência, serviços e diferenciais." defaultValue={profile.bio} /><span className="block text-xs font-normal text-slate-500">Até 600 caracteres.</span></label>
                <div className="grid gap-4 sm:grid-cols-2">
                  <label className="block space-y-1.5 text-sm font-medium text-slate-700"><span>Telefone</span><input className="h-12 w-full rounded-xl border border-slate-200 px-3.5 text-sm outline-none focus:border-emerald-800 focus:ring-4 focus:ring-emerald-900/10" maxLength={30} name="phone" type="tel" defaultValue={profile.phone ?? ""} /></label>
                  <label className="block space-y-1.5 text-sm font-medium text-slate-700"><span>WhatsApp</span><input className="h-12 w-full rounded-xl border border-slate-200 px-3.5 text-sm outline-none focus:border-emerald-800 focus:ring-4 focus:ring-emerald-900/10" maxLength={30} name="whatsapp" placeholder="Somente números ou com DDI" type="tel" defaultValue={profile.whatsapp ?? ""} /></label>
                </div>
              </div>
            </section>

            <CategorySelector categories={categories} initialSelectedIds={selectedCategoryIds} limit={categoryLimit.value} />

            <section className="rounded-[1.75rem] border border-slate-200 bg-white p-5 sm:p-7">
              <div className="flex items-center gap-3"><span className="flex size-10 items-center justify-center rounded-xl bg-[#e9f4d7] text-emerald-950"><MapPin className="size-4.5" /></span><div><h2 className="text-lg font-semibold text-emerald-950">Cidades atendidas</h2><p className="mt-1 text-sm text-slate-600">Informe até {cityLimit.value} cidades no formato Cidade - UF.</p></div></div>
              <textarea className="mt-5 min-h-24 w-full resize-y rounded-xl border border-slate-200 px-3.5 py-3 text-sm outline-none focus:border-emerald-800 focus:ring-4 focus:ring-emerald-900/10" name="citiesText" placeholder="Ex.: Cuiabá - MT, Várzea Grande - MT" defaultValue={citiesText} />
              <p className="mt-2 text-xs text-slate-500">Separe as cidades por vírgula. A lista de estados está pronta; as cidades são cadastradas ao salvar o perfil.</p>
            </section>

            <section className="flex flex-col justify-between gap-4 rounded-[1.75rem] border border-slate-200 bg-white p-5 sm:flex-row sm:items-center sm:p-7">
              <label className="flex items-start gap-3"><input className="mt-1 size-4 accent-emerald-900" defaultChecked={profile.isPublished} name="isPublished" type="checkbox" /><span><span className="block text-sm font-semibold text-emerald-950">Publicar perfil no marketplace</span><span className="mt-1 block text-xs leading-5 text-slate-500">Para publicar, preencha ao menos uma categoria, uma cidade e um WhatsApp.</span></span></label>
              <button className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-emerald-950 px-6 text-sm font-semibold text-white transition hover:bg-emerald-900" type="submit"><Save className="size-4" /> Salvar perfil</button>
            </section>
          </form>
        ) : (
          <p className="mt-7 rounded-2xl border border-slate-200 bg-white p-5 text-sm text-slate-600">Sua conta não tem permissão para editar o perfil. Peça ao proprietário da organização para liberar este acesso.</p>
        )}

        {canEdit ? <section className="mt-5 space-y-5">
          <div className="grid gap-5 lg:grid-cols-2">
            <ImageManagerCard title="Foto de perfil" description="Use uma foto sua ou o logotipo do seu negócio. JPG, PNG ou WEBP, até 5 MB." icon={<Camera className="size-5" />} image={profile.images.find((image) => image.type === "PROFILE")} profileSlug={profile.slug} tenantId={context.tenant.id} kind="PROFILE" action={uploadProfileImage} removeAction={deleteProfileImage} blobUploadsEnabled={Boolean(process.env.BLOB_READ_WRITE_TOKEN)} isVercel={Boolean(process.env.VERCEL)} />
            <ImageManagerCard title="Foto de capa" description="Escolha uma imagem horizontal para destacar seu perfil." icon={<ImagePlus className="size-5" />} image={profile.images.find((image) => image.type === "COVER")} profileSlug={profile.slug} tenantId={context.tenant.id} kind="COVER" action={uploadProfileImage} removeAction={deleteProfileImage} blobUploadsEnabled={Boolean(process.env.BLOB_READ_WRITE_TOKEN)} isVercel={Boolean(process.env.VERCEL)} />
          </div>

          <section className="rounded-[1.75rem] border border-slate-200 bg-white p-5 sm:p-7">
            <div className="flex flex-wrap items-end justify-between gap-3"><div><h2 className="text-lg font-semibold text-emerald-950">Fotos dos seus trabalhos</h2><p className="mt-1 text-sm text-slate-600">Mostre exemplos do seu trabalho no perfil público. Evite incluir dados pessoais dos clientes.</p></div><span className="rounded-full bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-600">{profile.images.filter((image) => image.type === "PORTFOLIO").length} / {photoLimit.value} fotos</span></div>
            <div className="mt-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{profile.images.filter((image) => image.type === "PORTFOLIO").map((image) => <article className="overflow-hidden rounded-2xl border border-slate-200" key={image.id}><Image alt={image.caption || "Trabalho realizado pelo profissional"} className="h-48 w-full object-cover" height={240} src={`/api/profile-images/${profile.slug}/${image.id}`} unoptimized width={360} /><div className="flex items-center justify-between gap-3 p-3"><p className="min-w-0 truncate text-xs font-medium text-slate-700">{image.caption || "Trabalho realizado"}</p><form action={deleteProfileImage}><input name="id" type="hidden" value={image.id} /><button aria-label="Remover foto do trabalho" className="flex size-9 shrink-0 items-center justify-center rounded-full border border-red-100 text-red-700 hover:bg-red-50" type="submit"><Trash2 className="size-4" /></button></form></div></article>)}</div>
            {profile.images.filter((image) => image.type === "PORTFOLIO").length < photoLimit.value ? process.env.BLOB_READ_WRITE_TOKEN ? <ProfileBlobUpload tenantId={context.tenant.id} kind="PORTFOLIO" compact /> : process.env.VERCEL ? <p className="mt-4 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">Configure o armazenamento privado da hospedagem para ativar o envio de fotos.</p> : <form action={uploadProfileImage} className="mt-5 grid gap-3 rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-4 sm:grid-cols-[1fr_1fr_auto] sm:items-end"><input name="kind" type="hidden" value="PORTFOLIO" /><label className="block space-y-1.5 text-xs font-semibold text-slate-700"><span>Foto do trabalho</span><input accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp" className="block min-h-10 w-full rounded-xl border border-slate-200 bg-white px-2 py-2 text-xs file:mr-2 file:rounded-full file:border-0 file:bg-emerald-950 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-white" name="image" required type="file" /></label><label className="block space-y-1.5 text-xs font-semibold text-slate-700"><span>Legenda (opcional)</span><input className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-normal" maxLength={120} name="caption" placeholder="Ex.: Instalação elétrica residencial" /></label><button className="inline-flex min-h-10 items-center justify-center gap-2 rounded-full bg-emerald-950 px-4 text-xs font-semibold text-white hover:bg-emerald-900" type="submit"><ImagePlus className="size-4" /> Adicionar foto</button></form> : <p className="mt-4 text-xs text-slate-500">Você atingiu o limite de fotos do seu plano.</p>}
          </section>
        </section> : null}
      </div>
    </main>
  );
}

function ImageManagerCard({ title, description, icon, image, profileSlug, tenantId, kind, action, removeAction, blobUploadsEnabled, isVercel }: { title: string; description: string; icon: React.ReactNode; image?: { id: string } | undefined; profileSlug: string; tenantId: string; kind: "PROFILE" | "COVER"; action: (formData: FormData) => Promise<void>; removeAction: (formData: FormData) => Promise<void>; blobUploadsEnabled: boolean; isVercel: boolean }) {
  return <section className="rounded-[1.5rem] border border-slate-200 bg-white p-5"><div className="flex items-start gap-3"><span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-[#e9f4d7] text-emerald-950">{icon}</span><div><h2 className="text-base font-semibold text-emerald-950">{title}</h2><p className="mt-1 text-xs leading-5 text-slate-500">{description}</p></div></div>{image ? <div className="mt-4 flex items-center gap-3"><Image alt={title} className="size-20 rounded-2xl border border-slate-200 object-cover" height={80} src={`/api/profile-images/${profileSlug}/${image.id}`} unoptimized width={80} /><form action={removeAction}><input name="id" type="hidden" value={image.id} /><button className="inline-flex min-h-9 items-center gap-2 rounded-full border border-slate-200 px-3 text-xs font-semibold text-slate-600 hover:bg-slate-50" type="submit"><Trash2 className="size-3.5" /> Remover</button></form></div> : <p className="mt-4 text-xs text-slate-400">Nenhuma imagem adicionada.</p>}{blobUploadsEnabled ? <ProfileBlobUpload tenantId={tenantId} kind={kind} /> : isVercel ? <p className="mt-4 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">Configure o armazenamento privado da hospedagem para ativar o envio de fotos.</p> : <form action={action} className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end"><input name="kind" type="hidden" value={kind} /><label className="block flex-1 space-y-1.5 text-xs font-semibold text-slate-700"><span>{image ? "Substituir imagem" : "Escolher imagem"}</span><input accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp" className="block min-h-10 w-full rounded-xl border border-slate-200 bg-white px-2 py-2 text-xs file:mr-2 file:rounded-full file:border-0 file:bg-emerald-950 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-white" name="image" required type="file" /></label><button className="inline-flex min-h-10 items-center justify-center gap-2 rounded-full bg-emerald-950 px-4 text-xs font-semibold text-white hover:bg-emerald-900" type="submit"><ImagePlus className="size-4" /> Salvar foto</button></form>}</section>;
}
