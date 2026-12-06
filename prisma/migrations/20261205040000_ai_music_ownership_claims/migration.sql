CREATE TYPE "public"."AiOwnershipClaimStatus" AS ENUM ('DRAFT', 'PENDING', 'APPROVED', 'REJECTED');

CREATE TABLE "public"."ai_music_ownership_claims" (
  "id" UUID NOT NULL,
  "shareId" UUID NOT NULL,
  "userId" UUID NOT NULL,
  "status" "public"."AiOwnershipClaimStatus" NOT NULL DEFAULT 'DRAFT',
  "challengeCode" TEXT NOT NULL,
  "evidence" TEXT,
  "proofUrl" TEXT,
  "ipHintMatched" BOOLEAN NOT NULL DEFAULT false,
  "reviewedById" UUID,
  "reviewNote" TEXT,
  "controlVerified" BOOLEAN NOT NULL DEFAULT false,
  "submittedAt" TIMESTAMP(3),
  "reviewedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "ai_music_ownership_claims_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "ai_ownership_claim_approved_control" CHECK ("status" <> 'APPROVED' OR ("controlVerified" = true AND "reviewedAt" IS NOT NULL)),
  CONSTRAINT "ai_ownership_claim_pending_evidence" CHECK ("status" <> 'PENDING' OR ("submittedAt" IS NOT NULL AND "evidence" IS NOT NULL AND char_length("evidence") BETWEEN 20 AND 2000 AND "proofUrl" IS NOT NULL AND char_length("proofUrl") > 0)),
  CONSTRAINT "ai_music_ownership_claims_shareId_fkey" FOREIGN KEY ("shareId") REFERENCES "public"."ai_music_shares"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "ai_music_ownership_claims_userId_fkey" FOREIGN KEY ("userId") REFERENCES "public"."users"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "ai_music_ownership_claims_reviewedById_fkey" FOREIGN KEY ("reviewedById") REFERENCES "public"."users"("id") ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "ai_music_ownership_claims_challengeCode_key" ON "public"."ai_music_ownership_claims"("challengeCode");
CREATE UNIQUE INDEX "ai_ownership_claim_open_request_key" ON "public"."ai_music_ownership_claims"("userId", "shareId") WHERE "status" IN ('DRAFT', 'PENDING');
CREATE INDEX "ai_music_ownership_claims_userId_createdAt_idx" ON "public"."ai_music_ownership_claims"("userId", "createdAt");
CREATE INDEX "ai_music_ownership_claims_status_createdAt_idx" ON "public"."ai_music_ownership_claims"("status", "createdAt");
CREATE INDEX "ai_music_ownership_claims_shareId_status_idx" ON "public"."ai_music_ownership_claims"("shareId", "status");

-- This migration records requests only; it never assigns historical ownership.
ALTER TABLE "public"."ai_music_ownership_claims" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "public"."ai_music_ownership_claims" FROM PUBLIC;
DO $ownership_claim_security$
DECLARE browser_role TEXT;
BEGIN
  FOREACH browser_role IN ARRAY ARRAY['anon', 'authenticated'] LOOP
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = browser_role) THEN
      EXECUTE format('REVOKE ALL ON TABLE public.ai_music_ownership_claims FROM %I', browser_role);
    END IF;
  END LOOP;
END
$ownership_claim_security$;
