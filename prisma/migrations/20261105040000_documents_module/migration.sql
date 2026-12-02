CREATE TYPE "DocumentEntityType" AS ENUM ('GENERAL', 'CUSTOMER', 'QUOTE', 'SERVICE_ORDER');

CREATE TABLE "Document" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "uploadedById" TEXT NOT NULL,
    "fileName" TEXT NOT NULL,
    "storageKey" TEXT NOT NULL,
    "mimeType" TEXT NOT NULL,
    "size" INTEGER NOT NULL,
    "entityType" "DocumentEntityType" NOT NULL DEFAULT 'GENERAL',
    "entityId" TEXT,
    "entityName" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Document_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "Document_storageKey_key" ON "Document"("storageKey");
CREATE INDEX "Document_tenantId_createdAt_idx" ON "Document"("tenantId", "createdAt");
CREATE INDEX "Document_tenantId_entityType_entityId_idx" ON "Document"("tenantId", "entityType", "entityId");

ALTER TABLE "Document" ADD CONSTRAINT "Document_tenantId_fkey"
  FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Document" ADD CONSTRAINT "Document_uploadedById_fkey"
  FOREIGN KEY ("uploadedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

INSERT INTO "Permission" ("id", "code", "name", "module", "description") VALUES
('perm-documents-view', 'documents.view', 'Ver documentos', 'Documentos', 'Consultar arquivos da organização.'),
('perm-documents-manage', 'documents.manage', 'Gerenciar documentos', 'Documentos', 'Enviar e remover documentos da organização.')
ON CONFLICT ("code") DO UPDATE SET
  "name" = EXCLUDED."name",
  "module" = EXCLUDED."module",
  "description" = EXCLUDED."description";

INSERT INTO "RolePermission" ("roleId", "permissionId")
SELECT r."id", p."id"
FROM "Role" r
CROSS JOIN "Permission" p
WHERE r."code" IN ('owner', 'admin')
  AND p."code" IN ('documents.view', 'documents.manage')
ON CONFLICT DO NOTHING;

UPDATE "PlatformModule"
SET "implementationReady" = true,
    "availableForNewUsers" = true,
    "allowTrial" = true,
    "trialDays" = 7,
    "limits" = '{"storageMb": 100, "maxFileSizeMb": 10}'::jsonb,
    "version" = '2.0.0',
    "updatedAt" = CURRENT_TIMESTAMP
WHERE "code" = 'documents';
