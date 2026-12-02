CREATE TYPE "ProviderImageType" AS ENUM ('PROFILE', 'COVER', 'PORTFOLIO');

CREATE TABLE "ProviderImage" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "profileId" TEXT NOT NULL,
    "storageKey" TEXT NOT NULL,
    "mimeType" TEXT NOT NULL,
    "size" INTEGER NOT NULL,
    "type" "ProviderImageType" NOT NULL,
    "caption" TEXT NOT NULL DEFAULT '',
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ProviderImage_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "ProviderImage_storageKey_key" ON "ProviderImage"("storageKey");
CREATE INDEX "ProviderImage_tenantId_profileId_type_sortOrder_idx" ON "ProviderImage"("tenantId", "profileId", "type", "sortOrder");

ALTER TABLE "ProviderImage" ADD CONSTRAINT "ProviderImage_tenantId_fkey"
  FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ProviderImage" ADD CONSTRAINT "ProviderImage_tenantId_profileId_fkey"
  FOREIGN KEY ("tenantId", "profileId") REFERENCES "ProviderProfile"("tenantId", "id") ON DELETE CASCADE ON UPDATE CASCADE;
