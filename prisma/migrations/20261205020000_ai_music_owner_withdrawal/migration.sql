-- The creator can withdraw a creation immediately without deleting its history.
ALTER TABLE "public"."ai_music_shares" ADD COLUMN "withdrawnAt" TIMESTAMP(3);

-- A withdrawn creation cannot be republished accidentally by moderation or any
-- other update. No public API is allowed to clear the withdrawal timestamp.
ALTER TABLE "public"."ai_music_shares"
  ADD CONSTRAINT "ai_music_shares_withdrawn_not_published"
  CHECK ("withdrawnAt" IS NULL OR ("isPublished" = false AND "moderationStatus" = 'REJECTED'));
