import { redirect } from "next/navigation";
import { WorkspaceShell } from "@/components/painel/workspace-shell";
import { getTenantContext } from "@/lib/auth/session";
import { hasPermission } from "@/lib/permissions/service";
import { resolveModuleAccess } from "@/lib/monetization/access";
import { prisma } from "@/lib/prisma";
import type { PermissionCode } from "@/modules/permissions/catalog";

const hrefByCode: Record<string, string> = {
  dashboard: "/painel",
  profile: "/painel/perfil",
  marketplace: "/profissionais",
  employees: "/painel/equipe",
  customers: "/painel/clientes",
  quotes: "/painel/orcamentos",
  "service-orders": "/painel/ordens",
  inventory: "/painel/estoque",
  finance: "/painel/financeiro",
  "cash-register": "/painel/caixa",
  schedule: "/painel/agenda",
  reports: "/painel/relatorios",
  documents: "/painel/documentos",
  marketing: "/painel/marketing",
  reviews: "/painel/avaliacoes",
};
const permissionByCode: Record<string, PermissionCode> = {
  dashboard: "dashboard.view", profile: "profile.view", marketplace: "profile.view", employees: "team.view", customers: "customers.view", quotes: "quotes.view", "service-orders": "service-orders.manage", inventory: "inventory.view", finance: "finance.view", "cash-register": "cash.view", schedule: "schedule.view", reports: "reports.view", documents: "documents.view", marketing: "marketing.view", reviews: "reviews.view",
};
const groupByCode: Record<string, string> = {
  dashboard: "Meu espaço", profile: "Meu espaço", marketplace: "Divulgação", marketing: "Divulgação", reviews: "Divulgação", employees: "Gestão", customers: "Comercial", quotes: "Comercial", "service-orders": "Operacional", inventory: "Operacional", schedule: "Operacional", finance: "Financeiro", "cash-register": "Financeiro", reports: "Gestão", documents: "Gestão",
};

export default async function ProviderWorkspaceLayout({ children }: { children: React.ReactNode }) {
  const context = await getTenantContext({ allowPasswordChange: true });
  if (!context) redirect("/entrar");
  if (context.user.mustChangePassword) return children;

  const modules = await prisma.platformModule.findMany({ orderBy: { sortOrder: "asc" }, select: { code: true, name: true, category: true, iconName: true } });
  const items = await Promise.all(modules.map(async (module) => {
    const permissionCode = permissionByCode[module.code] ?? "profile.view";
    const [access, permitted] = await Promise.all([
      resolveModuleAccess(context.tenant.id, module.code),
      hasPermission(context, permissionCode),
    ]);
    const allowed = Boolean(access?.allowed && permitted);
    const state = !access || access.status === "IN_DEVELOPMENT" ? "Em breve" : !permitted ? "Peça acesso ao administrador" : access.allowed ? "Liberado" : "Veja como ativar";
    const group = groupByCode[module.code] ?? "Gestão";
    return { code: module.code, label: module.name, href: hrefByCode[module.code] ?? `/painel/modulos?modulo=${encodeURIComponent(module.code)}`, group, icon: module.iconName, allowed, permissionGranted: permitted, state };
  }));

  return <WorkspaceShell tenantName={context.tenant.name} userName={context.user.name} items={items} isPlatformAdmin={context.user.isPlatformAdmin}>{children}</WorkspaceShell>;
}
