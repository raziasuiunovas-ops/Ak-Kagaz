CREATE TYPE "SupplierStatus" AS ENUM ('DRAFT', 'ACTIVE', 'INACTIVE');

CREATE TABLE "suppliers" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "contactName" TEXT,
    "phone" TEXT,
    "email" TEXT,
    "city" TEXT,
    "address" TEXT,
    "notes" TEXT,
    "status" "SupplierStatus" NOT NULL DEFAULT 'DRAFT',
    "approvedAt" TIMESTAMP(3),
    "approvedBy" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "suppliers_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "supplier_offers" (
    "id" TEXT NOT NULL,
    "supplierId" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "supplierSku" TEXT,
    "warehouseLocation" TEXT,
    "availableQuantity" INTEGER,
    "purchasePrice" DECIMAL(10,2) NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'KGS',
    "minOrderQuantity" INTEGER NOT NULL DEFAULT 1,
    "leadTimeDays" INTEGER,
    "lastVerifiedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "supplier_offers_pkey" PRIMARY KEY ("id")
);

ALTER TABLE "stock_receipts"
ADD COLUMN "supplierId" TEXT;

ALTER TABLE "stock_receipt_items"
ADD COLUMN "currency" TEXT NOT NULL DEFAULT 'KGS',
ADD COLUMN "supplierOfferId" TEXT;

CREATE INDEX "suppliers_name_idx" ON "suppliers"("name");
CREATE INDEX "suppliers_status_idx" ON "suppliers"("status");
CREATE UNIQUE INDEX "supplier_offers_supplierId_productId_key" ON "supplier_offers"("supplierId", "productId");
CREATE INDEX "supplier_offers_productId_idx" ON "supplier_offers"("productId");
CREATE INDEX "supplier_offers_supplierId_isActive_idx" ON "supplier_offers"("supplierId", "isActive");
CREATE INDEX "stock_receipts_supplierId_idx" ON "stock_receipts"("supplierId");
CREATE INDEX "stock_receipt_items_supplierOfferId_idx" ON "stock_receipt_items"("supplierOfferId");

ALTER TABLE "supplier_offers"
ADD CONSTRAINT "supplier_offers_supplierId_fkey"
FOREIGN KEY ("supplierId") REFERENCES "suppliers"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "supplier_offers"
ADD CONSTRAINT "supplier_offers_productId_fkey"
FOREIGN KEY ("productId") REFERENCES "products"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "stock_receipts"
ADD CONSTRAINT "stock_receipts_supplierId_fkey"
FOREIGN KEY ("supplierId") REFERENCES "suppliers"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "stock_receipt_items"
ADD CONSTRAINT "stock_receipt_items_supplierOfferId_fkey"
FOREIGN KEY ("supplierOfferId") REFERENCES "supplier_offers"("id") ON DELETE SET NULL ON UPDATE CASCADE;
