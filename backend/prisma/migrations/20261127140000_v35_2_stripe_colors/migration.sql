-- v35.2: Super Admin editable colours for the four-band top stripe. Additive only.
ALTER TABLE "PlatformSettings" ADD COLUMN IF NOT EXISTS "stripeRed" TEXT NOT NULL DEFAULT '#e3242b';
ALTER TABLE "PlatformSettings" ADD COLUMN IF NOT EXISTS "stripeNavy" TEXT NOT NULL DEFAULT '#1f3a8a';
ALTER TABLE "PlatformSettings" ADD COLUMN IF NOT EXISTS "stripeSky" TEXT NOT NULL DEFAULT '#2b9fe0';
ALTER TABLE "PlatformSettings" ADD COLUMN IF NOT EXISTS "stripeLeaf" TEXT NOT NULL DEFAULT '#3fa34d';
