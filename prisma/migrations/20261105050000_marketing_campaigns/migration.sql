CREATE TABLE "MarketingCampaign" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "createdById" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "clicks" INTEGER NOT NULL DEFAULT 0,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "MarketingCampaign_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "MarketingCampaign_code_key" ON "MarketingCampaign"("code");
CREATE INDEX "MarketingCampaign_tenantId_isActive_createdAt_idx" ON "MarketingCampaign"("tenantId", "isActive", "createdAt");

ALTER TABLE "MarketingCampaign" ADD CONSTRAINT "MarketingCampaign_tenantId_fkey"
  FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "MarketingCampaign" ADD CONSTRAINT "MarketingCampaign_createdById_fkey"
  FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

INSERT INTO "Permission" ("id", "code", "name", "module", "description") VALUES
('perm-marketing-view', 'marketing.view', 'Ver campanhas', 'Marketing', 'Consultar links e resultados das campanhas.'),
('perm-marketing-manage', 'marketing.manage', 'Gerenciar campanhas', 'Marketing', 'Criar e ativar links de divulgação.')
ON CONFLICT ("code") DO UPDATE SET
  "name" = EXCLUDED."name",
  "module" = EXCLUDED."module",
  "description" = EXCLUDED."description";

INSERT INTO "RolePermission" ("roleId", "permissionId")
SELECT r."id", p."id"
FROM "Role" r
CROSS JOIN "Permission" p
WHERE r."code" IN ('owner', 'admin')
  AND p."code" IN ('marketing.view', 'marketing.manage')
ON CONFLICT DO NOTHING;

UPDATE "PlatformModule"
SET "implementationReady" = true,
    "availableForNewUsers" = true,
    "allowTrial" = true,
    "trialDays" = 7,
    "limits" = '{"maxActiveCampaigns": 20}'::jsonb,
    "version" = '2.0.0',
    "updatedAt" = CURRENT_TIMESTAMP
WHERE "code" = 'marketing';
