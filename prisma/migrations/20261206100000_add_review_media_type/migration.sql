CREATE TYPE "ReviewMediaType" AS ENUM ('IMAGE', 'VIDEO');

ALTER TABLE "review_images"
ADD COLUMN "mediaType" "ReviewMediaType" NOT NULL DEFAULT 'IMAGE';
