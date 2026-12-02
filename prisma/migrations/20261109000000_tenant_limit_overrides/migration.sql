CREATE TABLE "TenantLimitOverride" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "value" INTEGER NOT NULL,
    "reason" TEXT NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdByUserId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "TenantLimitOverride_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "TenantLimitOverride_tenantId_key_isActive_createdAt_idx"
    ON "TenantLimitOverride"("tenantId", "key", "isActive", "createdAt");
CREATE INDEX "TenantLimitOverride_createdByUserId_createdAt_idx"
    ON "TenantLimitOverride"("createdByUserId", "createdAt");

ALTER TABLE "TenantLimitOverride" ADD CONSTRAINT "TenantLimitOverride_tenantId_fkey"
    FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "TenantLimitOverride" ADD CONSTRAINT "TenantLimitOverride_createdByUserId_fkey"
    FOREIGN KEY ("createdByUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
