-- CreateEnum
CREATE TYPE "ClaimStatus" AS ENUM ('SUBMITTED', 'VERIFICATION_REQUIRED', 'VERIFICATION_SUBMITTED', 'APPROVED', 'REJECTED', 'WITHDRAWN');

-- CreateEnum
CREATE TYPE "CaseStatus" AS ENUM ('OPEN', 'UNDER_VERIFICATION', 'MULTI_CLAIM_HOLD', 'APPROVED_FOR_HANDOVER', 'CLOSED_RETURNED', 'CLOSED_REJECTED');

-- CreateTable
CREATE TABLE "cases" (
    "id" TEXT NOT NULL,
    "case_number" TEXT NOT NULL,
    "found_item_id" TEXT NOT NULL,
    "status" "CaseStatus" NOT NULL DEFAULT 'OPEN',
    "assigned_to_id" TEXT,
    "internal_notes" TEXT,
    "resolution_summary" TEXT,
    "resolved_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "cases_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "case_assignments" (
    "id" TEXT NOT NULL,
    "case_id" TEXT NOT NULL,
    "staff_id" TEXT NOT NULL,
    "assigned_by_id" TEXT,
    "assigned_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "case_assignments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "claims" (
    "id" TEXT NOT NULL,
    "reference_code" TEXT NOT NULL,
    "case_id" TEXT,
    "match_id" TEXT,
    "lost_item_id" TEXT,
    "found_item_id" TEXT NOT NULL,
    "claimant_id" TEXT NOT NULL,
    "claimant_statement" TEXT NOT NULL,
    "status" "ClaimStatus" NOT NULL DEFAULT 'SUBMITTED',
    "is_multi_claim_flagged" BOOLEAN NOT NULL DEFAULT false,
    "reviewed_by_id" TEXT,
    "reviewed_at" TIMESTAMP(3),
    "decision_notes" TEXT,
    "rejection_reason" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "claims_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "verification_questions" (
    "id" TEXT NOT NULL,
    "claim_id" TEXT NOT NULL,
    "asked_by_id" TEXT NOT NULL,
    "question" TEXT NOT NULL,
    "expected_hint" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "verification_questions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "verification_responses" (
    "id" TEXT NOT NULL,
    "question_id" TEXT NOT NULL,
    "claim_id" TEXT NOT NULL,
    "responder_id" TEXT NOT NULL,
    "answer" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "verification_responses_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "custody_records" (
    "id" TEXT NOT NULL,
    "found_item_id" TEXT NOT NULL,
    "case_id" TEXT,
    "from_user_id" TEXT,
    "to_user_id" TEXT,
    "action" TEXT NOT NULL,
    "storage_location" TEXT,
    "notes" TEXT,
    "recorded_by_id" TEXT NOT NULL,
    "recorded_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "custody_records_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "handovers" (
    "id" TEXT NOT NULL,
    "case_id" TEXT NOT NULL,
    "claim_id" TEXT NOT NULL,
    "found_item_id" TEXT NOT NULL,
    "recipient_id" TEXT NOT NULL,
    "authorized_by_id" TEXT NOT NULL,
    "completed_by_id" TEXT,
    "handover_pin_hash" TEXT NOT NULL,
    "id_document_verified" BOOLEAN NOT NULL DEFAULT false,
    "id_document_type" TEXT,
    "id_last4" TEXT,
    "handover_notes" TEXT,
    "authorized_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completed_at" TIMESTAMP(3),

    CONSTRAINT "handovers_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "cases_case_number_key" ON "cases"("case_number");

-- CreateIndex
CREATE UNIQUE INDEX "cases_found_item_id_key" ON "cases"("found_item_id");

-- CreateIndex
CREATE INDEX "cases_status_idx" ON "cases"("status");

-- CreateIndex
CREATE INDEX "case_assignments_case_id_idx" ON "case_assignments"("case_id");

-- CreateIndex
CREATE INDEX "case_assignments_staff_id_idx" ON "case_assignments"("staff_id");

-- CreateIndex
CREATE UNIQUE INDEX "claims_reference_code_key" ON "claims"("reference_code");

-- CreateIndex
CREATE INDEX "claims_found_item_id_status_idx" ON "claims"("found_item_id", "status");

-- CreateIndex
CREATE INDEX "claims_claimant_id_status_idx" ON "claims"("claimant_id", "status");

-- CreateIndex
CREATE INDEX "claims_case_id_idx" ON "claims"("case_id");

-- CreateIndex
CREATE INDEX "verification_questions_claim_id_idx" ON "verification_questions"("claim_id");

-- CreateIndex
CREATE INDEX "verification_responses_claim_id_idx" ON "verification_responses"("claim_id");

-- CreateIndex
CREATE INDEX "verification_responses_question_id_idx" ON "verification_responses"("question_id");

-- CreateIndex
CREATE INDEX "custody_records_found_item_id_recorded_at_idx" ON "custody_records"("found_item_id", "recorded_at");

-- CreateIndex
CREATE INDEX "custody_records_case_id_idx" ON "custody_records"("case_id");

-- CreateIndex
CREATE UNIQUE INDEX "handovers_case_id_key" ON "handovers"("case_id");

-- CreateIndex
CREATE UNIQUE INDEX "handovers_claim_id_key" ON "handovers"("claim_id");

-- CreateIndex
CREATE UNIQUE INDEX "handovers_found_item_id_key" ON "handovers"("found_item_id");

-- AddForeignKey
ALTER TABLE "cases" ADD CONSTRAINT "cases_found_item_id_fkey" FOREIGN KEY ("found_item_id") REFERENCES "found_items"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cases" ADD CONSTRAINT "cases_assigned_to_id_fkey" FOREIGN KEY ("assigned_to_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "case_assignments" ADD CONSTRAINT "case_assignments_case_id_fkey" FOREIGN KEY ("case_id") REFERENCES "cases"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "case_assignments" ADD CONSTRAINT "case_assignments_staff_id_fkey" FOREIGN KEY ("staff_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "claims" ADD CONSTRAINT "claims_case_id_fkey" FOREIGN KEY ("case_id") REFERENCES "cases"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "claims" ADD CONSTRAINT "claims_match_id_fkey" FOREIGN KEY ("match_id") REFERENCES "item_matches"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "claims" ADD CONSTRAINT "claims_lost_item_id_fkey" FOREIGN KEY ("lost_item_id") REFERENCES "lost_items"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "claims" ADD CONSTRAINT "claims_found_item_id_fkey" FOREIGN KEY ("found_item_id") REFERENCES "found_items"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "claims" ADD CONSTRAINT "claims_claimant_id_fkey" FOREIGN KEY ("claimant_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "claims" ADD CONSTRAINT "claims_reviewed_by_id_fkey" FOREIGN KEY ("reviewed_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "verification_questions" ADD CONSTRAINT "verification_questions_claim_id_fkey" FOREIGN KEY ("claim_id") REFERENCES "claims"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "verification_questions" ADD CONSTRAINT "verification_questions_asked_by_id_fkey" FOREIGN KEY ("asked_by_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "verification_responses" ADD CONSTRAINT "verification_responses_question_id_fkey" FOREIGN KEY ("question_id") REFERENCES "verification_questions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "verification_responses" ADD CONSTRAINT "verification_responses_claim_id_fkey" FOREIGN KEY ("claim_id") REFERENCES "claims"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "verification_responses" ADD CONSTRAINT "verification_responses_responder_id_fkey" FOREIGN KEY ("responder_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "custody_records" ADD CONSTRAINT "custody_records_found_item_id_fkey" FOREIGN KEY ("found_item_id") REFERENCES "found_items"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "custody_records" ADD CONSTRAINT "custody_records_case_id_fkey" FOREIGN KEY ("case_id") REFERENCES "cases"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "custody_records" ADD CONSTRAINT "custody_records_from_user_id_fkey" FOREIGN KEY ("from_user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "custody_records" ADD CONSTRAINT "custody_records_to_user_id_fkey" FOREIGN KEY ("to_user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "custody_records" ADD CONSTRAINT "custody_records_recorded_by_id_fkey" FOREIGN KEY ("recorded_by_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "handovers" ADD CONSTRAINT "handovers_case_id_fkey" FOREIGN KEY ("case_id") REFERENCES "cases"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "handovers" ADD CONSTRAINT "handovers_claim_id_fkey" FOREIGN KEY ("claim_id") REFERENCES "claims"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "handovers" ADD CONSTRAINT "handovers_found_item_id_fkey" FOREIGN KEY ("found_item_id") REFERENCES "found_items"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "handovers" ADD CONSTRAINT "handovers_recipient_id_fkey" FOREIGN KEY ("recipient_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "handovers" ADD CONSTRAINT "handovers_authorized_by_id_fkey" FOREIGN KEY ("authorized_by_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "handovers" ADD CONSTRAINT "handovers_completed_by_id_fkey" FOREIGN KEY ("completed_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
