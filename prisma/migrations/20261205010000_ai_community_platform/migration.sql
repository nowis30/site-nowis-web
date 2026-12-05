-- CreateEnum
CREATE TYPE "public"."AiModerationStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED');

-- AlterTable
ALTER TABLE "public"."ai_artist_profiles" ADD COLUMN     "allowMessages" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "contactByNowis" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "contactEmail" TEXT,
ADD COLUMN     "contactEmailPublic" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "moderationReason" TEXT,
ADD COLUMN     "moderationStatus" "public"."AiModerationStatus" NOT NULL DEFAULT 'PENDING';

-- AlterTable
ALTER TABLE "public"."ai_music_shares" ADD COLUMN     "moderationReason" TEXT,
ADD COLUMN     "moderationStatus" "public"."AiModerationStatus" NOT NULL DEFAULT 'PENDING';

-- AlterTable
ALTER TABLE "public"."ai_music_comments" ADD COLUMN     "moderationReason" TEXT,
ADD COLUMN     "moderationStatus" "public"."AiModerationStatus" NOT NULL DEFAULT 'PENDING';

-- CreateTable
CREATE TABLE "public"."ai_music_ratings" (
    "shareId" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "rating" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ai_music_ratings_pkey" PRIMARY KEY ("shareId","userId")
);

-- CreateTable
CREATE TABLE "public"."ai_artist_ratings" (
    "artistProfileId" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "rating" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ai_artist_ratings_pkey" PRIMARY KEY ("artistProfileId","userId")
);

-- CreateTable
CREATE TABLE "public"."ai_community_chat_messages" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "displayName" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "moderationStatus" "public"."AiModerationStatus" NOT NULL DEFAULT 'PENDING',
    "moderationReason" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ai_community_chat_messages_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."ai_community_messages" (
    "id" UUID NOT NULL,
    "senderId" UUID NOT NULL,
    "recipientId" UUID NOT NULL,
    "message" TEXT NOT NULL,
    "moderationStatus" "public"."AiModerationStatus" NOT NULL DEFAULT 'PENDING',
    "moderationReason" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ai_community_messages_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."ai_community_sessions" (
    "id" UUID NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "userId" UUID NOT NULL,
    "identityHash" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ai_community_sessions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."ai_community_login_tokens" (
    "id" UUID NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "displayName" TEXT NOT NULL,
    "identityHash" TEXT,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ai_community_login_tokens_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ai_community_chat_messages_moderationStatus_createdAt_idx" ON "public"."ai_community_chat_messages"("moderationStatus", "createdAt");

-- CreateIndex
CREATE INDEX "ai_community_messages_senderId_createdAt_idx" ON "public"."ai_community_messages"("senderId", "createdAt");

-- CreateIndex
CREATE INDEX "ai_community_messages_recipientId_moderationStatus_createdA_idx" ON "public"."ai_community_messages"("recipientId", "moderationStatus", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "ai_community_sessions_tokenHash_key" ON "public"."ai_community_sessions"("tokenHash");

-- CreateIndex
CREATE INDEX "ai_community_sessions_expiresAt_idx" ON "public"."ai_community_sessions"("expiresAt");

-- CreateIndex
CREATE UNIQUE INDEX "ai_community_login_tokens_tokenHash_key" ON "public"."ai_community_login_tokens"("tokenHash");

-- CreateIndex
CREATE INDEX "ai_community_login_tokens_expiresAt_idx" ON "public"."ai_community_login_tokens"("expiresAt");

-- AddForeignKey
ALTER TABLE "public"."ai_music_ratings" ADD CONSTRAINT "ai_music_ratings_shareId_fkey" FOREIGN KEY ("shareId") REFERENCES "public"."ai_music_shares"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."ai_music_ratings" ADD CONSTRAINT "ai_music_ratings_userId_fkey" FOREIGN KEY ("userId") REFERENCES "public"."users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."ai_artist_ratings" ADD CONSTRAINT "ai_artist_ratings_artistProfileId_fkey" FOREIGN KEY ("artistProfileId") REFERENCES "public"."ai_artist_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."ai_artist_ratings" ADD CONSTRAINT "ai_artist_ratings_userId_fkey" FOREIGN KEY ("userId") REFERENCES "public"."users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."ai_community_chat_messages" ADD CONSTRAINT "ai_community_chat_messages_userId_fkey" FOREIGN KEY ("userId") REFERENCES "public"."users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."ai_community_messages" ADD CONSTRAINT "ai_community_messages_senderId_fkey" FOREIGN KEY ("senderId") REFERENCES "public"."users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."ai_community_messages" ADD CONSTRAINT "ai_community_messages_recipientId_fkey" FOREIGN KEY ("recipientId") REFERENCES "public"."users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."ai_community_sessions" ADD CONSTRAINT "ai_community_sessions_userId_fkey" FOREIGN KEY ("userId") REFERENCES "public"."users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Preserve previously published artists and creations. Existing comments await
-- review because they previously had no moderation stage at all.
UPDATE "public"."ai_artist_profiles" SET "moderationStatus" = 'APPROVED';
UPDATE "public"."ai_music_shares" SET "moderationStatus" = 'APPROVED' WHERE "isPublished" = true;
UPDATE "public"."ai_music_shares" SET "moderationStatus" = 'REJECTED' WHERE "isPublished" = false;

ALTER TABLE "public"."ai_music_ratings" ADD CONSTRAINT "ai_music_ratings_range" CHECK ("rating" BETWEEN 1 AND 5);
ALTER TABLE "public"."ai_artist_ratings" ADD CONSTRAINT "ai_artist_ratings_range" CHECK ("rating" BETWEEN 1 AND 5);
ALTER TABLE "public"."ai_community_messages" ADD CONSTRAINT "ai_community_messages_distinct_users" CHECK ("senderId" <> "recipientId");

-- The application authorizes access through server-side Prisma. Browser Data
-- API roles must never read private addresses, sessions, or pending content.
DO $community_security$
DECLARE
  table_name TEXT;
  browser_role TEXT;
BEGIN
  FOREACH table_name IN ARRAY ARRAY[
    'ai_artist_profiles', 'ai_music_shares', 'ai_music_comments', 'ai_music_likes',
    'ai_music_ratings', 'ai_artist_ratings', 'ai_community_chat_messages',
    'ai_community_messages', 'ai_community_sessions', 'ai_community_login_tokens'
  ] LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', table_name);
    EXECUTE format('REVOKE ALL ON TABLE public.%I FROM PUBLIC', table_name);
    FOREACH browser_role IN ARRAY ARRAY['anon', 'authenticated'] LOOP
      IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = browser_role) THEN
        EXECUTE format('REVOKE ALL ON TABLE public.%I FROM %I', table_name, browser_role);
      END IF;
    END LOOP;
  END LOOP;
END
$community_security$;
