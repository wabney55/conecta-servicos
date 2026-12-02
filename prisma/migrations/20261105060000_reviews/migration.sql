ALTER TABLE "ServiceOrder" ADD COLUMN "reviewToken" TEXT;
CREATE UNIQUE INDEX "ServiceOrder_reviewToken_key" ON "ServiceOrder"("reviewToken");

CREATE TABLE "Review" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "serviceOrderId" TEXT NOT NULL,
    "rating" INTEGER NOT NULL,
    "comment" TEXT NOT NULL DEFAULT '',
    "isPublished" BOOLEAN NOT NULL DEFAULT false,
    "submittedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "Review_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "Review_serviceOrderId_key" ON "Review"("serviceOrderId");
CREATE INDEX "Review_tenantId_isPublished_submittedAt_idx" ON "Review"("tenantId", "isPublished", "submittedAt");

ALTER TABLE "Review" ADD CONSTRAINT "Review_tenantId_fkey"
  FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Review" ADD CONSTRAINT "Review_serviceOrderId_fkey"
  FOREIGN KEY ("serviceOrderId") REFERENCES "ServiceOrder"("id") ON DELETE CASCADE ON UPDATE CASCADE;

INSERT INTO "Permission" ("id", "code", "name", "module", "description") VALUES
('perm-reviews-view', 'reviews.view', 'Ver avaliações', 'Avaliações', 'Consultar avaliações recebidas pela organização.'),
('perm-reviews-manage', 'reviews.manage', 'Gerenciar avaliações', 'Avaliações', 'Publicar ou ocultar avaliações no perfil público.')
ON CONFLICT ("code") DO UPDATE SET
  "name" = EXCLUDED."name",
  "module" = EXCLUDED."module",
  "description" = EXCLUDED."description";

INSERT INTO "RolePermission" ("roleId", "permissionId")
SELECT r."id", p."id"
FROM "Role" r
CROSS JOIN "Permission" p
WHERE r."code" IN ('owner', 'admin')
  AND p."code" IN ('reviews.view', 'reviews.manage')
ON CONFLICT DO NOTHING;

INSERT INTO "PlatformModule" ("id", "code", "name", "shortDescription", "description", "category", "iconName", "isActive", "availableForNewUsers", "implementationReady", "isFree", "allowTrial", "trialDays", "sortOrder", "version", "updatedAt")
VALUES ('module-reviews', 'reviews', 'Avaliações', 'Receba opiniões de clientes atendidos.', 'Solicite avaliações vinculadas a ordens concluídas e revise antes de publicar no perfil.', 'Divulgação', 'Star', true, true, true, false, true, 7, 15, '1.0.0', CURRENT_TIMESTAMP)
ON CONFLICT ("code") DO UPDATE SET
  "name" = EXCLUDED."name",
  "shortDescription" = EXCLUDED."shortDescription",
  "description" = EXCLUDED."description",
  "isActive" = true,
  "implementationReady" = true,
  "availableForNewUsers" = true,
  "allowTrial" = true,
  "trialDays" = 7,
  "version" = '1.0.0',
  "updatedAt" = CURRENT_TIMESTAMP;
