ALTER TABLE "users"
ADD COLUMN "customerNumber" SERIAL NOT NULL;

CREATE UNIQUE INDEX "users_customerNumber_key" ON "users"("customerNumber");

ALTER TABLE "orders"
ADD COLUMN "orderReference" TEXT,
ADD COLUMN "orderDate" DATE,
ADD COLUMN "dailySequence" INTEGER;

WITH ranked_orders AS (
  SELECT
    "id",
    "orderNumber" AS "existingReference",
    ("createdAt" AT TIME ZONE 'UTC' AT TIME ZONE 'Asia/Bishkek')::date AS "localOrderDate",
    ROW_NUMBER() OVER (
      PARTITION BY ("createdAt" AT TIME ZONE 'UTC' AT TIME ZONE 'Asia/Bishkek')::date
      ORDER BY "createdAt", "id"
    )::INTEGER AS "sequence"
  FROM "orders"
)
UPDATE "orders" AS orders
SET
  "orderReference" = ranked."existingReference",
  "orderDate" = ranked."localOrderDate",
  "dailySequence" = ranked."sequence",
  "orderNumber" = TO_CHAR(ranked."localOrderDate", 'DD.MM') || '-' || LPAD(ranked."sequence"::text, 5, '0')
FROM ranked_orders AS ranked
WHERE orders."id" = ranked."id";

ALTER TABLE "orders"
ALTER COLUMN "orderReference" SET NOT NULL,
ALTER COLUMN "orderDate" SET NOT NULL,
ALTER COLUMN "dailySequence" SET NOT NULL;

DROP INDEX "orders_orderNumber_key";

CREATE UNIQUE INDEX "orders_orderReference_key" ON "orders"("orderReference");
CREATE UNIQUE INDEX "orders_orderDate_dailySequence_key" ON "orders"("orderDate", "dailySequence");

CREATE TABLE "order_daily_sequences" (
  "orderDate" DATE NOT NULL,
  "lastSequence" INTEGER NOT NULL,
  CONSTRAINT "order_daily_sequences_pkey" PRIMARY KEY ("orderDate")
);

INSERT INTO "order_daily_sequences" ("orderDate", "lastSequence")
SELECT "orderDate", MAX("dailySequence")
FROM "orders"
GROUP BY "orderDate";
