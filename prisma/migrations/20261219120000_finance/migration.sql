ALTER TABLE "stocks" ADD COLUMN "averageUnitCost" DECIMAL(18,4);
ALTER TABLE "order_items" ADD COLUMN "unitCost" DECIMAL(18,4);
CREATE TABLE "finance_accounts" (
  "id" TEXT NOT NULL, "name" TEXT NOT NULL, "kind" TEXT NOT NULL, "location" TEXT, "warehouseId" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "finance_accounts_pkey" PRIMARY KEY ("id")
);
ALTER TABLE "finance_accounts" ADD CONSTRAINT "finance_accounts_warehouseId_fkey" FOREIGN KEY ("warehouseId") REFERENCES "warehouses"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
INSERT INTO "finance_accounts" ("id", "name", "kind") VALUES ('online', 'Онлайн-платежи', 'ONLINE');
CREATE TABLE "finance_entries" (
  "id" TEXT NOT NULL, "accountId" TEXT NOT NULL, "targetId" TEXT, "receiptId" TEXT, "kind" TEXT NOT NULL,
  "amount" DECIMAL(18,2) NOT NULL, "cost" DECIMAL(18,2), "units" INTEGER,
  "category" TEXT NOT NULL, "note" TEXT, "receiptUrl" TEXT, "day" TEXT NOT NULL,
  "createdBy" TEXT NOT NULL, "voidedAt" TIMESTAMP(3), "voidedBy" TEXT, "voidReason" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "finance_entries_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "finance_entries_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "finance_accounts"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "finance_entries_targetId_fkey" FOREIGN KEY ("targetId") REFERENCES "finance_accounts"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE INDEX "finance_entries_day_idx" ON "finance_entries"("day");
CREATE INDEX "finance_entries_receiptId_idx" ON "finance_entries"("receiptId");
CREATE INDEX "finance_entries_accountId_day_idx" ON "finance_entries"("accountId", "day");
CREATE TABLE "finance_attachments" (
  "id" TEXT NOT NULL, "entryId" TEXT NOT NULL, "name" TEXT NOT NULL, "mime" TEXT NOT NULL, "data" BYTEA NOT NULL,
  CONSTRAINT "finance_attachments_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "finance_attachments_entryId_fkey" FOREIGN KEY ("entryId") REFERENCES "finance_entries"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "finance_attachments_entryId_key" ON "finance_attachments"("entryId");
CREATE TABLE "finance_sale_items" (
  "id" TEXT NOT NULL, "entryId" TEXT NOT NULL, "stockId" TEXT NOT NULL, "productId" TEXT NOT NULL,
  "quantity" INTEGER NOT NULL, "unitPrice" DECIMAL(18,2) NOT NULL, "unitCost" DECIMAL(18,4),
  CONSTRAINT "finance_sale_items_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "finance_sale_items_entryId_fkey" FOREIGN KEY ("entryId") REFERENCES "finance_entries"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "finance_sale_items_entryId_idx" ON "finance_sale_items"("entryId");
CREATE TABLE "finance_closings" (
  "id" TEXT NOT NULL, "accountId" TEXT NOT NULL, "day" TEXT NOT NULL,
  "expected" DECIMAL(18,2) NOT NULL, "counted" DECIMAL(18,2) NOT NULL, "note" TEXT,
  "createdBy" TEXT NOT NULL, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "finance_closings_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "finance_closings_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "finance_accounts"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "finance_closings_accountId_day_key" ON "finance_closings"("accountId", "day");
CREATE TABLE "finance_cost_basis" (
  "id" TEXT NOT NULL, "stockId" TEXT NOT NULL, "unitCost" DECIMAL(18,4) NOT NULL,
  "quantity" INTEGER NOT NULL, "note" TEXT NOT NULL, "createdBy" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "finance_cost_basis_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "finance_cost_basis_stockId_createdAt_idx" ON "finance_cost_basis"("stockId", "createdAt");

INSERT INTO "roles" ("id", "name", "displayNameRu", "displayNameKy", "description", "isSystem", "updatedAt") VALUES ('finance-accountant-role', 'ACCOUNTANT', 'Бухгалтер', 'Бухгалтер', 'Просмотр финансовых отчётов', true, CURRENT_TIMESTAMP) ON CONFLICT ("name") DO NOTHING;
