ALTER TABLE "public"."ai_artist_profiles"
  ADD COLUMN "emailActivityNotifications" BOOLEAN NOT NULL DEFAULT true;

CREATE TYPE "public"."AiActivityEmailKind" AS ENUM ('SONG_RATING', 'ARTIST_RATING', 'COMMENT', 'MESSAGE');
CREATE TYPE "public"."AiActivityEmailStatus" AS ENUM ('PENDING', 'PROCESSING', 'SENT', 'CANCELLED', 'REVIEW');

CREATE TABLE "public"."ai_community_email_notifications" (
  "id" UUID NOT NULL,
  "eventKey" TEXT NOT NULL,
  "kind" "public"."AiActivityEmailKind" NOT NULL,
  "sourceId" UUID NOT NULL,
  "actorId" UUID NOT NULL,
  "artistProfileId" UUID NOT NULL,
  "status" "public"."AiActivityEmailStatus" NOT NULL DEFAULT 'PENDING',
  "attempts" INTEGER NOT NULL DEFAULT 0,
  "nextAttemptAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "lockedUntil" TIMESTAMP(3),
  "leaseToken" UUID,
  "firstAttemptAt" TIMESTAMP(3),
  "payload" JSONB,
  "providerMessageId" TEXT,
  "sentAt" TIMESTAMP(3),
  "lastErrorCode" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "ai_community_email_notifications_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "ai_activity_email_attempts_nonnegative" CHECK ("attempts" >= 0),
  CONSTRAINT "ai_activity_email_payload_attempt" CHECK (("payload" IS NULL) = ("firstAttemptAt" IS NULL)),
  CONSTRAINT "ai_activity_email_sent_receipt" CHECK ("status" <> 'SENT' OR ("sentAt" IS NOT NULL AND "providerMessageId" IS NOT NULL)),
  CONSTRAINT "ai_community_email_notifications_artistProfileId_fkey" FOREIGN KEY ("artistProfileId") REFERENCES "public"."ai_artist_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "ai_community_email_notifications_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "public"."users"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "ai_community_email_notifications_eventKey_key" ON "public"."ai_community_email_notifications"("eventKey");
CREATE INDEX "ai_community_email_notifications_status_nextAttemptAt_idx" ON "public"."ai_community_email_notifications"("status", "nextAttemptAt");
CREATE INDEX "ai_community_email_notifications_status_lockedUntil_idx" ON "public"."ai_community_email_notifications"("status", "lockedUntil");
CREATE INDEX "ai_community_email_notifications_artistProfileId_createdAt_idx" ON "public"."ai_community_email_notifications"("artistProfileId", "createdAt");

-- No historic activity is backfilled and no existing publication is changed.
-- Outbox addresses and delivery state are available only through server-side Prisma.
ALTER TABLE "public"."ai_community_email_notifications" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "public"."ai_community_email_notifications" FROM PUBLIC;
DO $activity_email_security$
DECLARE browser_role TEXT;
BEGIN
  FOREACH browser_role IN ARRAY ARRAY['anon', 'authenticated'] LOOP
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = browser_role) THEN
      EXECUTE format('REVOKE ALL ON TABLE public.ai_community_email_notifications FROM %I', browser_role);
    END IF;
  END LOOP;
END
$activity_email_security$;
