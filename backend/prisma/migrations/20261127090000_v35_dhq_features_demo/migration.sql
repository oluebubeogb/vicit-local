-- v35: Super Admin feature switches + demo-data tagging. Additive only.
ALTER TABLE "PlatformSettings" ADD COLUMN IF NOT EXISTS "featureDispatch" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "PlatformSettings" ADD COLUMN IF NOT EXISTS "featureAttendance" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "PlatformSettings" ADD COLUMN IF NOT EXISTS "featureContractors" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "Invite" ADD COLUMN IF NOT EXISTS "isDemo" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "AuditLog" ADD COLUMN IF NOT EXISTS "isDemo" BOOLEAN NOT NULL DEFAULT false;
-- v35: DHQ colours are the default brand (navy primary, sky-blue secondary).
ALTER TABLE "Organisation" ALTER COLUMN "primaryColor" SET DEFAULT '#1f3a8a';
ALTER TABLE "Organisation" ALTER COLUMN "secondaryColor" SET DEFAULT '#2b9fe0';
