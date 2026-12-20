-- Keep addresses used by past orders while removing them from the address book.
ALTER TABLE "user_addresses" ADD COLUMN IF NOT EXISTS "archivedAt" TIMESTAMP(3);
