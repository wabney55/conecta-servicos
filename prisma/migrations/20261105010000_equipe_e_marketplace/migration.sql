CREATE TABLE "Role" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "isSystem" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "Role_pkey" PRIMARY KEY ("id")
);

ALTER TABLE "User" ADD COLUMN "username" TEXT;
ALTER TABLE "User" ADD COLUMN "mustChangePassword" BOOLEAN NOT NULL DEFAULT false;
CREATE UNIQUE INDEX "User_username_key" ON "User"("username");

CREATE TABLE "Permission" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "module" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    CONSTRAINT "Permission_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "RolePermission" (
    "roleId" TEXT NOT NULL,
    "permissionId" TEXT NOT NULL,
    CONSTRAINT "RolePermission_pkey" PRIMARY KEY ("roleId", "permissionId")
);

CREATE TABLE "UserPermission" (
    "tenantId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "permissionId" TEXT NOT NULL,
    "allowed" BOOLEAN NOT NULL DEFAULT true,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "UserPermission_pkey" PRIMARY KEY ("tenantId", "userId", "permissionId")
);

CREATE TABLE "TenantInvitation" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "invitedByUserId" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "role" "TenantRole" NOT NULL DEFAULT 'MEMBER',
    "tokenHash" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "acceptedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "TenantInvitation_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "AuditLog" (
    "id" TEXT NOT NULL,
    "actorUserId" TEXT,
    "tenantId" TEXT,
    "action" TEXT NOT NULL,
    "entity" TEXT NOT NULL,
    "entityId" TEXT,
    "metadata" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "AuditLog_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "ProviderProfile" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "displayName" TEXT NOT NULL,
    "bio" TEXT NOT NULL DEFAULT '',
    "phone" TEXT,
    "whatsapp" TEXT,
    "isPublished" BOOLEAN NOT NULL DEFAULT false,
    "profileViews" INTEGER NOT NULL DEFAULT 0,
    "contactClicks" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "ProviderProfile_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "ServiceCategory" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "parentId" TEXT,
    CONSTRAINT "ServiceCategory_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "State" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    CONSTRAINT "State_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "City" (
    "id" TEXT NOT NULL,
    "stateId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    CONSTRAINT "City_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "ProviderCategory" (
    "tenantId" TEXT NOT NULL,
    "profileId" TEXT NOT NULL,
    "categoryId" TEXT NOT NULL,
    CONSTRAINT "ProviderCategory_pkey" PRIMARY KEY ("tenantId", "profileId", "categoryId")
);

CREATE TABLE "ProviderCity" (
    "tenantId" TEXT NOT NULL,
    "profileId" TEXT NOT NULL,
    "cityId" TEXT NOT NULL,
    CONSTRAINT "ProviderCity_pkey" PRIMARY KEY ("tenantId", "profileId", "cityId")
);

CREATE UNIQUE INDEX "Role_tenantId_code_key" ON "Role"("tenantId", "code");
CREATE INDEX "Role_tenantId_isSystem_idx" ON "Role"("tenantId", "isSystem");
CREATE UNIQUE INDEX "Permission_code_key" ON "Permission"("code");
CREATE INDEX "RolePermission_permissionId_idx" ON "RolePermission"("permissionId");
CREATE INDEX "UserPermission_tenantId_permissionId_allowed_idx" ON "UserPermission"("tenantId", "permissionId", "allowed");
CREATE UNIQUE INDEX "TenantInvitation_tokenHash_key" ON "TenantInvitation"("tokenHash");
CREATE INDEX "TenantInvitation_tenantId_acceptedAt_expiresAt_idx" ON "TenantInvitation"("tenantId", "acceptedAt", "expiresAt");
CREATE INDEX "TenantInvitation_email_expiresAt_idx" ON "TenantInvitation"("email", "expiresAt");
CREATE INDEX "AuditLog_tenantId_createdAt_idx" ON "AuditLog"("tenantId", "createdAt");
CREATE INDEX "AuditLog_actorUserId_createdAt_idx" ON "AuditLog"("actorUserId", "createdAt");
CREATE INDEX "AuditLog_entity_entityId_idx" ON "AuditLog"("entity", "entityId");
CREATE UNIQUE INDEX "ProviderProfile_tenantId_key" ON "ProviderProfile"("tenantId");
CREATE UNIQUE INDEX "ProviderProfile_slug_key" ON "ProviderProfile"("slug");
CREATE UNIQUE INDEX "ProviderProfile_tenantId_id_key" ON "ProviderProfile"("tenantId", "id");
CREATE INDEX "ProviderProfile_isPublished_displayName_idx" ON "ProviderProfile"("isPublished", "displayName");
CREATE UNIQUE INDEX "ServiceCategory_slug_key" ON "ServiceCategory"("slug");
CREATE INDEX "ServiceCategory_isActive_sortOrder_idx" ON "ServiceCategory"("isActive", "sortOrder");
CREATE INDEX "ServiceCategory_parentId_idx" ON "ServiceCategory"("parentId");
CREATE UNIQUE INDEX "State_code_key" ON "State"("code");
CREATE UNIQUE INDEX "City_stateId_slug_key" ON "City"("stateId", "slug");
CREATE INDEX "City_name_idx" ON "City"("name");
CREATE INDEX "ProviderCategory_categoryId_tenantId_idx" ON "ProviderCategory"("categoryId", "tenantId");
CREATE INDEX "ProviderCity_cityId_tenantId_idx" ON "ProviderCity"("cityId", "tenantId");

ALTER TABLE "TenantMember" ADD COLUMN "roleId" TEXT;
CREATE INDEX "TenantMember_tenantId_roleId_idx" ON "TenantMember"("tenantId", "roleId");

ALTER TABLE "Role" ADD CONSTRAINT "Role_tenantId_fkey"
  FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "TenantMember" ADD CONSTRAINT "TenantMember_roleId_fkey"
  FOREIGN KEY ("roleId") REFERENCES "Role"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "RolePermission" ADD CONSTRAINT "RolePermission_roleId_fkey"
  FOREIGN KEY ("roleId") REFERENCES "Role"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "RolePermission" ADD CONSTRAINT "RolePermission_permissionId_fkey"
  FOREIGN KEY ("permissionId") REFERENCES "Permission"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "UserPermission" ADD CONSTRAINT "UserPermission_tenantId_userId_fkey"
  FOREIGN KEY ("tenantId", "userId") REFERENCES "TenantMember"("tenantId", "userId") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "UserPermission" ADD CONSTRAINT "UserPermission_permissionId_fkey"
  FOREIGN KEY ("permissionId") REFERENCES "Permission"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "TenantInvitation" ADD CONSTRAINT "TenantInvitation_tenantId_fkey"
  FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "TenantInvitation" ADD CONSTRAINT "TenantInvitation_invitedByUserId_fkey"
  FOREIGN KEY ("invitedByUserId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "AuditLog" ADD CONSTRAINT "AuditLog_actorUserId_fkey"
  FOREIGN KEY ("actorUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "AuditLog" ADD CONSTRAINT "AuditLog_tenantId_fkey"
  FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "ProviderProfile" ADD CONSTRAINT "ProviderProfile_tenantId_fkey"
  FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ServiceCategory" ADD CONSTRAINT "ServiceCategory_parentId_fkey"
  FOREIGN KEY ("parentId") REFERENCES "ServiceCategory"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "City" ADD CONSTRAINT "City_stateId_fkey"
  FOREIGN KEY ("stateId") REFERENCES "State"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ProviderCategory" ADD CONSTRAINT "ProviderCategory_tenantId_profileId_fkey"
  FOREIGN KEY ("tenantId", "profileId") REFERENCES "ProviderProfile"("tenantId", "id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ProviderCategory" ADD CONSTRAINT "ProviderCategory_categoryId_fkey"
  FOREIGN KEY ("categoryId") REFERENCES "ServiceCategory"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "ProviderCity" ADD CONSTRAINT "ProviderCity_tenantId_profileId_fkey"
  FOREIGN KEY ("tenantId", "profileId") REFERENCES "ProviderProfile"("tenantId", "id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ProviderCity" ADD CONSTRAINT "ProviderCity_cityId_fkey"
  FOREIGN KEY ("cityId") REFERENCES "City"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

INSERT INTO "State" ("id", "code", "name") VALUES
('state-AC', 'AC', 'Acre'), ('state-AL', 'AL', 'Alagoas'), ('state-AP', 'AP', 'Amapá'),
('state-AM', 'AM', 'Amazonas'), ('state-BA', 'BA', 'Bahia'), ('state-CE', 'CE', 'Ceará'),
('state-DF', 'DF', 'Distrito Federal'), ('state-ES', 'ES', 'Espírito Santo'), ('state-GO', 'GO', 'Goiás'),
('state-MA', 'MA', 'Maranhão'), ('state-MT', 'MT', 'Mato Grosso'), ('state-MS', 'MS', 'Mato Grosso do Sul'),
('state-MG', 'MG', 'Minas Gerais'), ('state-PA', 'PA', 'Pará'), ('state-PB', 'PB', 'Paraíba'),
('state-PR', 'PR', 'Paraná'), ('state-PE', 'PE', 'Pernambuco'), ('state-PI', 'PI', 'Piauí'),
('state-RJ', 'RJ', 'Rio de Janeiro'), ('state-RN', 'RN', 'Rio Grande do Norte'), ('state-RS', 'RS', 'Rio Grande do Sul'),
('state-RO', 'RO', 'Rondônia'), ('state-RR', 'RR', 'Roraima'), ('state-SC', 'SC', 'Santa Catarina'),
('state-SP', 'SP', 'São Paulo'), ('state-SE', 'SE', 'Sergipe'), ('state-TO', 'TO', 'Tocantins');

INSERT INTO "ServiceCategory" ("id", "name", "slug", "sortOrder") VALUES
('cat-pedreiro', 'Pedreiro', 'pedreiro', 1),
('cat-pintor', 'Pintor', 'pintor', 2),
('cat-eletricista', 'Eletricista', 'eletricista', 3),
('cat-encanador', 'Encanador', 'encanador', 4),
('cat-diarista', 'Diarista', 'diarista', 5),
('cat-faxineira', 'Faxineira', 'faxineira', 6),
('cat-jardineiro', 'Jardineiro', 'jardineiro', 7),
('cat-ar-condicionado', 'Técnico de ar-condicionado', 'tecnico-ar-condicionado', 8),
('cat-mecanico', 'Mecânico', 'mecanico', 9),
('cat-serralheiro', 'Serralheiro', 'serralheiro', 10),
('cat-marceneiro', 'Marceneiro', 'marceneiro', 11),
('cat-carpinteiro', 'Carpinteiro', 'carpinteiro', 12),
('cat-gesseiro', 'Gesseiro', 'gesseiro', 13),
('cat-montador-moveis', 'Montador de móveis', 'montador-moveis', 14),
('cat-informatica', 'Técnico de informática', 'tecnico-informatica', 15),
('cat-cameras', 'Instalador de câmeras', 'instalador-cameras', 16),
('cat-chaveiro', 'Chaveiro', 'chaveiro', 17),
('cat-vidraceiro', 'Vidraceiro', 'vidraceiro', 18),
('cat-soldador', 'Soldador', 'soldador', 19),
('cat-dedetizador', 'Dedetizador', 'dedetizador', 20),
('cat-cuidador', 'Cuidador', 'cuidador', 21),
('cat-mudanca', 'Serviços de mudança', 'servicos-mudanca', 22),
('cat-limpeza', 'Serviços de limpeza', 'servicos-limpeza', 23),
('cat-energia-solar', 'Instalador de energia solar', 'instalador-energia-solar', 24),
('cat-outros', 'Outros', 'outros', 25);
