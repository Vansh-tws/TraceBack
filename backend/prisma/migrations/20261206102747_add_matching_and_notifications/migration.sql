-- CreateEnum
CREATE TYPE "MatchStatus" AS ENUM ('PENDING_REVIEW', 'AUTHORIZED_LEAD', 'DISMISSED', 'CLAIM_SUBMITTED', 'RESOLVED');

-- CreateTable
CREATE TABLE "item_matches" (
    "id" TEXT NOT NULL,
    "lost_item_id" TEXT NOT NULL,
    "found_item_id" TEXT NOT NULL,
    "score" DOUBLE PRECISION NOT NULL,
    "confidence_band" TEXT NOT NULL,
    "factor_breakdown" JSONB NOT NULL,
    "reasons" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "status" "MatchStatus" NOT NULL DEFAULT 'PENDING_REVIEW',
    "reviewed_by_id" TEXT,
    "reviewed_at" TIMESTAMP(3),
    "review_notes" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "item_matches_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "match_access" (
    "id" TEXT NOT NULL,
    "match_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "access_role" TEXT NOT NULL,
    "can_view_lead" BOOLEAN NOT NULL DEFAULT true,
    "granted_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "match_access_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "notifications" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "entity_type" TEXT,
    "entity_id" TEXT,
    "is_read" BOOLEAN NOT NULL DEFAULT false,
    "read_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "notifications_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "item_matches_status_score_idx" ON "item_matches"("status", "score");

-- CreateIndex
CREATE UNIQUE INDEX "item_matches_lost_item_id_found_item_id_key" ON "item_matches"("lost_item_id", "found_item_id");

-- CreateIndex
CREATE INDEX "match_access_user_id_idx" ON "match_access"("user_id");

-- CreateIndex
CREATE UNIQUE INDEX "match_access_match_id_user_id_key" ON "match_access"("match_id", "user_id");

-- CreateIndex
CREATE INDEX "notifications_user_id_is_read_idx" ON "notifications"("user_id", "is_read");

-- CreateIndex
CREATE INDEX "notifications_created_at_idx" ON "notifications"("created_at");

-- AddForeignKey
ALTER TABLE "item_matches" ADD CONSTRAINT "item_matches_lost_item_id_fkey" FOREIGN KEY ("lost_item_id") REFERENCES "lost_items"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "item_matches" ADD CONSTRAINT "item_matches_found_item_id_fkey" FOREIGN KEY ("found_item_id") REFERENCES "found_items"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "item_matches" ADD CONSTRAINT "item_matches_reviewed_by_id_fkey" FOREIGN KEY ("reviewed_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "match_access" ADD CONSTRAINT "match_access_match_id_fkey" FOREIGN KEY ("match_id") REFERENCES "item_matches"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "match_access" ADD CONSTRAINT "match_access_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
