-- AlterTable
ALTER TABLE "reviews" ADD COLUMN "authorName" TEXT;
ALTER TABLE "reviews" ADD COLUMN "source" TEXT NOT NULL DEFAULT 'Вживую';

-- Update existing reviews to have authorName from user profile
UPDATE "reviews" r
SET "authorName" = COALESCE(
  (SELECT up."firstName" || ' ' || COALESCE(up."lastName", '')
   FROM "users" u
   LEFT JOIN "user_profiles" up ON u.id = up."userId"
   WHERE u.id = r."userId"
   LIMIT 1
  ),
  'Аноним'
)
WHERE "authorName" IS NULL;

-- Make authorName required
ALTER TABLE "reviews" ALTER COLUMN "authorName" SET NOT NULL;
