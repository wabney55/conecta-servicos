import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight, Megaphone, MousePointerClick, Pause, Play, Plus, Share2 } from "lucide-react";
import { BusinessCard, BusinessInput, BusinessShell } from "@/components/business/business-shell";
import { CopyCampaignLink } from "@/components/marketing/copy-campaign-link";
import { Button } from "@/components/ui/button";
import { hasPermission } from "@/lib/permissions/service";
import { prisma } from "@/lib/prisma";
import { requireBusinessAccess } from "@/lib/tenant/business-access";
import { createCampaign, setCampaignActive } from "./actions";

export const metadata: Metadata = { title: "Marketing" };

function campaignUrl(code: string) {
  const baseUrl = process.env.APP_BASE_URL ?? "http://localhost:3000";
  try {
    return new URL(`/c/${code}`, baseUrl).toString();
  } catch {
    return `http://localhost:3000/c/${code}`;
  }
}

export default async function MarketingPage({ searchParams }: { searchParams: Promise<{ salvo?: string; atualizado?: string; erro?: string }> }) {
  const context = await requireBusinessAccess("marketing", "marketing.view");
  const query = await searchParams;
  const canManage = await hasPermission(context, "marketing.manage");
  const [campaigns, activeCount, profile, module] = await Promise.all([
    prisma.marketingCampaign.findMany({ where: { tenantId: context.tenant.id }, orderBy: { createdAt: "desc" }, take: 100 }),
    prisma.marketingCampaign.count({ where: { tenantId: context.tenant.id, isActive: true } }),
    prisma.providerProfile.findUnique({ where: { tenantId: context.tenant.id }, select: { slug: true, isPublished: true } }),
    prisma.platformModule.findUnique({ where: { code: "marketing" }, select: { limits: true } }),
  ]);
  const configuredLimit = module?.limits;
  const limit = typeof configuredLimit === "object" && configuredLimit !== null && !Array.isArray(configuredLimit) && typeof configuredLimit.maxActiveCampaigns === "number" ? configuredLimit.maxActiveCampaigns : 20;
  const errors: Record<string, string> = {
    nome: "Informe um nome de 2 a 80 caracteres.",
    perfil: "Publique seu perfil antes de criar um link de divulgação.",
    limite: `Você chegou ao limite de ${limit} campanhas ativas. Pause uma para ativar outra.`,
    salvar: "Não foi possível salvar a campanha. Tente novamente.",
    campanha: "Essa campanha não está mais disponível.",
  };

  return (
    <BusinessShell title="Marketing" description="Crie links para divulgar seu perfil e acompanhe quantas pessoas acessaram por cada campanha.">
      {query.salvo ? <p className="mb-5 rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-800">Link de campanha criado. Compartilhe pelo WhatsApp ou copie para usar onde quiser.</p> : null}
      {query.atualizado ? <p className="mb-5 rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-800">Campanha atualizada.</p> : null}
      {query.erro ? <p className="mb-5 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{errors[query.erro] ?? "Não foi possível concluir a operação."}</p> : null}

      <div className="mb-5 grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-5"><p className="text-xs font-medium text-slate-500">Campanhas ativas</p><p className="mt-2 text-3xl font-semibold text-emerald-950">{activeCount}<span className="text-base font-medium text-slate-400"> / {limit}</span></p></div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5"><p className="text-xs font-medium text-slate-500">Acessos pelos links</p><p className="mt-2 flex items-center gap-2 text-3xl font-semibold text-emerald-950"><MousePointerClick className="size-6 text-emerald-700" />{campaigns.reduce((total, campaign) => total + campaign.clicks, 0)}</p></div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5"><p className="text-xs font-medium text-slate-500">Perfil divulgado</p>{profile?.isPublished ? <Link className="mt-2 inline-flex items-center gap-1 text-sm font-semibold text-emerald-800 hover:underline" href={`/profissional/${profile.slug}`} target="_blank">Abrir perfil <ArrowUpRight className="size-4" /></Link> : <p className="mt-2 text-sm font-medium text-slate-600">Ainda não publicado</p>}</div>
      </div>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.4fr)_minmax(18rem,0.6fr)]">
        <BusinessCard title="Seus links de campanha">
          <div className="space-y-3">
            {campaigns.length ? campaigns.map((campaign) => {
              const url = campaignUrl(campaign.code);
              const shareUrl = `https://wa.me/?text=${encodeURIComponent(`${campaign.name}: ${url}`)}`;
              return <article className="rounded-xl border border-slate-200 p-4" key={campaign.id}>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0"><p className="font-semibold text-emerald-950">{campaign.name}</p><p className="mt-1 text-xs text-slate-500">Criada em {campaign.createdAt.toLocaleDateString("pt-BR")} · {campaign.clicks} acesso(s)</p></div>
                  <span className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${campaign.isActive ? "bg-emerald-50 text-emerald-800" : "bg-slate-100 text-slate-500"}`}>{campaign.isActive ? "Ativa" : "Pausada"}</span>
                </div>
                <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                  <input aria-label={`Link da campanha ${campaign.name}`} className="h-10 min-w-0 flex-1 rounded-lg border border-slate-200 bg-slate-50 px-3 text-xs text-slate-600" readOnly value={url} />
                  {campaign.isActive ? <><CopyCampaignLink value={url} /><a className="inline-flex h-10 items-center justify-center gap-2 rounded-full bg-[#e9f4d7] px-4 text-xs font-semibold text-emerald-950 hover:bg-[#dff0c5]" href={shareUrl} rel="noreferrer" target="_blank"><Share2 className="size-4" /> WhatsApp</a></> : null}
                </div>
                {canManage ? <form action={setCampaignActive} className="mt-3"><input name="id" type="hidden" value={campaign.id} /><input name="active" type="hidden" value={String(!campaign.isActive)} /><button className="inline-flex min-h-9 items-center gap-2 rounded-full border border-slate-200 px-3 text-xs font-semibold text-slate-600 hover:bg-slate-50" type="submit">{campaign.isActive ? <><Pause className="size-3.5" /> Pausar link</> : <><Play className="size-3.5" /> Reativar link</>}</button></form> : null}
              </article>;
            }) : <div className="rounded-xl border border-dashed border-slate-300 px-5 py-10 text-center"><Megaphone className="mx-auto size-7 text-slate-400" /><p className="mt-3 text-sm font-medium text-slate-700">Nenhuma campanha criada</p><p className="mt-1 text-xs text-slate-500">Dê um nome para a campanha e compartilhe o link rastreável.</p></div>}
          </div>
        </BusinessCard>

        {canManage ? <BusinessCard title="Criar campanha">
          <p className="mb-4 text-sm leading-6 text-slate-600">Cada link encaminha ao seu perfil público e conta os acessos. Você pode criar até {limit} campanhas ativas.</p>
          {profile?.isPublished ? <form action={createCampaign} className="space-y-4"><BusinessInput label="Nome da campanha" name="name" maxLength={80} minLength={2} placeholder="Ex.: Divulgação no Instagram" required /><Button className="w-full" disabled={activeCount >= limit} type="submit"><Plus className="size-4" /> Criar link</Button></form> : <div className="rounded-xl bg-amber-50 p-4 text-sm leading-6 text-amber-900">Publique seu perfil para gerar links de campanha. <Link className="font-semibold underline" href="/painel/perfil">Ir para o perfil</Link></div>}
        </BusinessCard> : null}
      </div>
    </BusinessShell>
  );
}
