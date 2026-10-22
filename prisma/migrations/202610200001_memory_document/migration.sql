-- Additive migration: legacy rows remain available for backwards-compatible reads.
ALTER TABLE "life_maps" ADD COLUMN IF NOT EXISTS "snapshot" JSONB;
ALTER TABLE "life_maps" ADD COLUMN IF NOT EXISTS "revision" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "share_links" ADD COLUMN IF NOT EXISTS "snapshot" JSONB;
