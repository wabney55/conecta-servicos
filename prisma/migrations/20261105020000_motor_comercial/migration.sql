CREATE TYPE "EntitlementSource" AS ENUM ('FREE', 'TRIAL', 'INDIVIDUAL', 'PLAN', 'MANUAL', 'PROMOTION');
CREATE TYPE "EntitlementStatus" AS ENUM ('ACTIVE', 'EXPIRED', 'SUSPENDED', 'CANCELLED');
CREATE TYPE "TrialStatus" AS ENUM ('ACTIVE', 'EXPIRED', 'SUSPENDED', 'CANCELLED');

CREATE TABLE "PlatformModule" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "shortDescription" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "iconName" TEXT NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "availableForNewUsers" BOOLEAN NOT NULL DEFAULT false,
    "implementationReady" BOOLEAN NOT NULL DEFAULT false,
    "isFree" BOOLEAN NOT NULL DEFAULT false,
    "allowTrial" BOOLEAN NOT NULL DEFAULT false,
    "trialDays" INTEGER,
    "monthlyPrice" DECIMAL(10,2),
    "annualPrice" DECIMAL(10,2),
    "oneTimePrice" DECIMAL(10,2),
    "limits" JSONB,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "version" TEXT NOT NULL DEFAULT '1.0.0',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "PlatformModule_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "Plan" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "description" TEXT NOT NULL DEFAULT '',
    "monthlyPrice" DECIMAL(10,2),
    "annualPrice" DECIMAL(10,2),
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "isDefault" BOOLEAN NOT NULL DEFAULT false,
    "userLimit" INTEGER NOT NULL DEFAULT 1,
    "trialDays" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "Plan_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "PlanModule" (
    "planId" TEXT NOT NULL,
    "moduleId" TEXT NOT NULL,
    "included" BOOLEAN NOT NULL DEFAULT true,
    CONSTRAINT "PlanModule_pkey" PRIMARY KEY ("planId", "moduleId")
);

CREATE TABLE "PlanLimit" (
    "id" TEXT NOT NULL,
    "planId" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "value" INTEGER NOT NULL,
    CONSTRAINT "PlanLimit_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "ModuleEntitlement" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "moduleId" TEXT NOT NULL,
    "planId" TEXT,
    "source" "EntitlementSource" NOT NULL,
    "status" "EntitlementStatus" NOT NULL DEFAULT 'ACTIVE',
    "startsAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "endsAt" TIMESTAMP(3),
    "grantReason" TEXT,
    "grantedByUserId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "ModuleEntitlement_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "ModuleTrial" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "moduleId" TEXT NOT NULL,
    "status" "TrialStatus" NOT NULL DEFAULT 'ACTIVE',
    "startsAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "endsAt" TIMESTAMP(3) NOT NULL,
    "activatedById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ModuleTrial_pkey" PRIMARY KEY ("id")
);

ALTER TABLE "Tenant" ADD COLUMN "currentPlanId" TEXT;

CREATE UNIQUE INDEX "PlatformModule_code_key" ON "PlatformModule"("code");
CREATE INDEX "PlatformModule_isActive_availableForNewUsers_sortOrder_idx" ON "PlatformModule"("isActive", "availableForNewUsers", "sortOrder");
CREATE INDEX "PlatformModule_implementationReady_isFree_idx" ON "PlatformModule"("implementationReady", "isFree");
CREATE UNIQUE INDEX "Plan_slug_key" ON "Plan"("slug");
CREATE INDEX "Plan_isActive_isDefault_idx" ON "Plan"("isActive", "isDefault");
CREATE INDEX "PlanModule_moduleId_included_idx" ON "PlanModule"("moduleId", "included");
CREATE UNIQUE INDEX "PlanLimit_planId_key_key" ON "PlanLimit"("planId", "key");
CREATE INDEX "ModuleEntitlement_tenantId_moduleId_status_endsAt_idx" ON "ModuleEntitlement"("tenantId", "moduleId", "status", "endsAt");
CREATE INDEX "ModuleEntitlement_source_status_endsAt_idx" ON "ModuleEntitlement"("source", "status", "endsAt");
CREATE UNIQUE INDEX "ModuleTrial_tenantId_moduleId_key" ON "ModuleTrial"("tenantId", "moduleId");
CREATE INDEX "ModuleTrial_status_endsAt_idx" ON "ModuleTrial"("status", "endsAt");

ALTER TABLE "PlanModule" ADD CONSTRAINT "PlanModule_planId_fkey"
  FOREIGN KEY ("planId") REFERENCES "Plan"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "PlanModule" ADD CONSTRAINT "PlanModule_moduleId_fkey"
  FOREIGN KEY ("moduleId") REFERENCES "PlatformModule"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "PlanLimit" ADD CONSTRAINT "PlanLimit_planId_fkey"
  FOREIGN KEY ("planId") REFERENCES "Plan"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ModuleEntitlement" ADD CONSTRAINT "ModuleEntitlement_tenantId_fkey"
  FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ModuleEntitlement" ADD CONSTRAINT "ModuleEntitlement_moduleId_fkey"
  FOREIGN KEY ("moduleId") REFERENCES "PlatformModule"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "ModuleEntitlement" ADD CONSTRAINT "ModuleEntitlement_planId_fkey"
  FOREIGN KEY ("planId") REFERENCES "Plan"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "ModuleEntitlement" ADD CONSTRAINT "ModuleEntitlement_grantedByUserId_fkey"
  FOREIGN KEY ("grantedByUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "ModuleTrial" ADD CONSTRAINT "ModuleTrial_tenantId_fkey"
  FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ModuleTrial" ADD CONSTRAINT "ModuleTrial_moduleId_fkey"
  FOREIGN KEY ("moduleId") REFERENCES "PlatformModule"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "ModuleTrial" ADD CONSTRAINT "ModuleTrial_activatedById_fkey"
  FOREIGN KEY ("activatedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Tenant" ADD CONSTRAINT "Tenant_currentPlanId_fkey"
  FOREIGN KEY ("currentPlanId") REFERENCES "Plan"("id") ON DELETE SET NULL ON UPDATE CASCADE;

INSERT INTO "PlatformModule" ("id", "code", "name", "shortDescription", "description", "category", "iconName", "isActive", "availableForNewUsers", "implementationReady", "isFree", "allowTrial", "trialDays", "sortOrder", "updatedAt") VALUES
('module-dashboard', 'dashboard', 'Dashboard básico', 'Uma visão simples do seu espaço.', 'Resumo do perfil e acesso ao ambiente da organização.', 'Gestão', 'LayoutDashboard', true, true, true, true, false, NULL, 1, CURRENT_TIMESTAMP),
('module-profile', 'profile', 'Perfil profissional', 'Apresente seu trabalho no marketplace.', 'Gerencie sua apresentação, categorias e cidades atendidas.', 'Divulgação', 'ContactRound', true, true, true, true, false, NULL, 2, CURRENT_TIMESTAMP),
('module-marketplace', 'marketplace', 'Marketplace', 'Publique e receba contatos de clientes.', 'Perfil público, pesquisa e contato direto pelo WhatsApp.', 'Divulgação', 'Store', true, true, true, true, false, NULL, 3, CURRENT_TIMESTAMP),
('module-employees', 'employees', 'Equipe e funcionários', 'Convide pessoas e configure acessos.', 'Gerencie colaboradores, papéis e permissões da organização.', 'Administração', 'UsersRound', true, true, true, false, true, 7, 4, CURRENT_TIMESTAMP),
('module-customers', 'customers', 'Clientes', 'Organize seus contatos comerciais.', 'Cadastro e histórico de clientes atendidos.', 'Comercial', 'Users', true, false, false, false, false, NULL, 5, CURRENT_TIMESTAMP),
('module-quotes', 'quotes', 'Orçamentos', 'Crie e compartilhe propostas.', 'Elabore orçamentos profissionais e acompanhe aprovações.', 'Comercial', 'FileText', true, false, false, false, true, 7, 6, CURRENT_TIMESTAMP),
('module-service-orders', 'service-orders', 'Ordens de serviço', 'Acompanhe a execução dos trabalhos.', 'Abra, atribua e atualize ordens de serviço.', 'Operacional', 'ClipboardList', true, false, false, false, false, NULL, 7, CURRENT_TIMESTAMP),
('module-inventory', 'inventory', 'Estoque', 'Controle produtos e movimentações.', 'Entradas, saídas, ajustes e alertas de estoque mínimo.', 'Operacional', 'Boxes', true, false, false, false, true, 15, 8, CURRENT_TIMESTAMP),
('module-finance', 'finance', 'Financeiro', 'Acompanhe receitas e despesas.', 'Contas a pagar e receber, baixas e fluxo de caixa.', 'Financeiro', 'Wallet', true, false, false, false, true, 7, 9, CURRENT_TIMESTAMP),
('module-cash-register', 'cash-register', 'Caixa', 'Registre aberturas e fechamentos.', 'Entradas, saídas, suprimentos, sangrias e conferência.', 'Financeiro', 'Banknote', true, false, false, false, false, NULL, 10, CURRENT_TIMESTAMP),
('module-schedule', 'schedule', 'Agenda', 'Organize compromissos e atendimentos.', 'Agendamentos diários, semanais e mensais.', 'Operacional', 'CalendarDays', true, false, false, false, true, 30, 11, CURRENT_TIMESTAMP),
('module-reports', 'reports', 'Relatórios', 'Acompanhe os resultados do negócio.', 'Relatórios operacionais e financeiros conforme os módulos ativos.', 'Gestão', 'ChartNoAxesCombined', true, false, false, false, false, NULL, 12, CURRENT_TIMESTAMP),
('module-documents', 'documents', 'Documentos', 'Guarde arquivos ligados aos atendimentos.', 'Documentos por cliente, orçamento e ordem de serviço.', 'Gestão', 'FolderOpen', true, false, false, false, false, NULL, 13, CURRENT_TIMESTAMP),
('module-marketing', 'marketing', 'Marketing', 'Prepare ações para divulgar seus serviços.', 'Campanhas, cupons e links personalizados.', 'Divulgação', 'Megaphone', true, false, false, false, false, NULL, 14, CURRENT_TIMESTAMP);

UPDATE "PlatformModule" SET "limits" = '{"categories": 5, "cities": 5, "photos": 10}'::jsonb WHERE "code" = 'profile';
UPDATE "PlatformModule" SET "limits" = '{"employees": 3}'::jsonb WHERE "code" = 'employees';

INSERT INTO "Plan" ("id", "name", "slug", "description", "monthlyPrice", "annualPrice", "isActive", "isDefault", "userLimit", "updatedAt")
VALUES ('plan-gratuito', 'Gratuito', 'gratuito', 'Comece sem custo com perfil público e ferramentas básicas.', 0, 0, true, true, 1, CURRENT_TIMESTAMP);

INSERT INTO "PlanModule" ("planId", "moduleId", "included") VALUES
('plan-gratuito', 'module-dashboard', true),
('plan-gratuito', 'module-profile', true),
('plan-gratuito', 'module-marketplace', true);

UPDATE "Tenant" SET "currentPlanId" = 'plan-gratuito';

INSERT INTO "PlanLimit" ("id", "planId", "key", "value") VALUES
('limit-free-categories', 'plan-gratuito', 'categories', 5),
('limit-free-cities', 'plan-gratuito', 'cities', 5),
('limit-free-photos', 'plan-gratuito', 'photos', 10),
('limit-free-employees', 'plan-gratuito', 'employees', 0);

INSERT INTO "ModuleEntitlement" ("id", "tenantId", "moduleId", "planId", "source", "status", "startsAt", "createdAt", "updatedAt")
SELECT 'plan-' || t."id" || '-' || pm."moduleId", t."id", pm."moduleId", pm."planId", 'PLAN', 'ACTIVE', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM "Tenant" t JOIN "PlanModule" pm ON pm."planId" = t."currentPlanId"
WHERE pm."included" = true;
