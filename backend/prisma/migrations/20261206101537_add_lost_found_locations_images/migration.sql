-- CreateEnum
CREATE TYPE "ItemCategory" AS ENUM ('ELECTRONICS', 'ID_CARDS_DOCUMENTS', 'KEYS', 'WALLETS_BAGS', 'BOOKS_NOTES', 'ACCESSORIES_WATCHES', 'CLOTHING', 'BOTTLES_UMBRELLAS', 'OTHER');

-- CreateEnum
CREATE TYPE "ItemSensitivity" AS ENUM ('STANDARD', 'HIGH_VALUE', 'SENSITIVE_ID', 'URGENT');

-- CreateEnum
CREATE TYPE "LostItemStatus" AS ENUM ('OPEN', 'POTENTIAL_MATCH', 'CLAIM_IN_PROGRESS', 'RECOVERED', 'CLOSED', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "FoundItemStatus" AS ENUM ('REPORTED', 'PENDING_DEPT_RECEIPT', 'IN_CUSTODY', 'POTENTIAL_MATCH', 'CLAIM_REVIEW', 'READY_FOR_HANDOVER', 'RETURNED', 'ARCHIVED_UNCLAIMED');

-- CreateEnum
CREATE TYPE "ImageStorageProvider" AS ENUM ('CLOUDINARY', 'PRIVATE_LOCAL');

-- CreateEnum
CREATE TYPE "ImageTargetType" AS ENUM ('LOST_ITEM', 'FOUND_ITEM');

-- CreateTable
CREATE TABLE "campus_locations" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "building" TEXT NOT NULL,
    "zone_type" TEXT NOT NULL,
    "proximity_group" TEXT NOT NULL,
    "aliases" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "campus_locations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "lost_items" (
    "id" TEXT NOT NULL,
    "reference_code" TEXT NOT NULL,
    "reporter_id" TEXT NOT NULL,
    "item_name" TEXT NOT NULL,
    "category" "ItemCategory" NOT NULL DEFAULT 'OTHER',
    "sensitivity_level" "ItemSensitivity" NOT NULL DEFAULT 'STANDARD',
    "description" TEXT,
    "colour" TEXT,
    "location_id" TEXT,
    "location_detail" TEXT,
    "approximate_lost_at" TIMESTAMP(3),
    "distinctive_features" TEXT,
    "masked_identifier" TEXT,
    "additional_notes" TEXT,
    "status" "LostItemStatus" NOT NULL DEFAULT 'OPEN',
    "closed_reason" TEXT,
    "closed_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "lost_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "found_items" (
    "id" TEXT NOT NULL,
    "reference_code" TEXT NOT NULL,
    "finder_id" TEXT NOT NULL,
    "item_name" TEXT NOT NULL,
    "category" "ItemCategory" NOT NULL DEFAULT 'OTHER',
    "sensitivity_level" "ItemSensitivity" NOT NULL DEFAULT 'STANDARD',
    "description" TEXT,
    "colour" TEXT,
    "visible_characteristics" TEXT,
    "masked_identifier" TEXT,
    "location_id" TEXT,
    "discovery_location_detail" TEXT,
    "discovered_at" TIMESTAMP(3) NOT NULL,
    "intake_mode" TEXT NOT NULL DEFAULT 'STANDARD',
    "dropoff_desk" TEXT,
    "storage_location" TEXT,
    "acknowledged_by_id" TEXT,
    "acknowledged_at" TIMESTAMP(3),
    "retention_expires_at" TIMESTAMP(3),
    "status" "FoundItemStatus" NOT NULL DEFAULT 'REPORTED',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "found_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "item_images" (
    "id" TEXT NOT NULL,
    "target_type" "ImageTargetType" NOT NULL,
    "lost_item_id" TEXT,
    "found_item_id" TEXT,
    "uploaded_by_id" TEXT NOT NULL,
    "storage_provider" "ImageStorageProvider" NOT NULL,
    "asset_key" TEXT NOT NULL,
    "mime_type" TEXT NOT NULL,
    "byte_size" INTEGER NOT NULL,
    "exif_stripped" BOOLEAN NOT NULL DEFAULT true,
    "is_restricted" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "item_images_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "campus_locations_code_key" ON "campus_locations"("code");

-- CreateIndex
CREATE INDEX "campus_locations_proximity_group_idx" ON "campus_locations"("proximity_group");

-- CreateIndex
CREATE UNIQUE INDEX "lost_items_reference_code_key" ON "lost_items"("reference_code");

-- CreateIndex
CREATE INDEX "lost_items_reporter_id_idx" ON "lost_items"("reporter_id");

-- CreateIndex
CREATE INDEX "lost_items_category_status_idx" ON "lost_items"("category", "status");

-- CreateIndex
CREATE INDEX "lost_items_location_id_idx" ON "lost_items"("location_id");

-- CreateIndex
CREATE INDEX "lost_items_created_at_idx" ON "lost_items"("created_at");

-- CreateIndex
CREATE UNIQUE INDEX "found_items_reference_code_key" ON "found_items"("reference_code");

-- CreateIndex
CREATE INDEX "found_items_finder_id_idx" ON "found_items"("finder_id");

-- CreateIndex
CREATE INDEX "found_items_category_status_idx" ON "found_items"("category", "status");

-- CreateIndex
CREATE INDEX "found_items_location_id_idx" ON "found_items"("location_id");

-- CreateIndex
CREATE INDEX "found_items_retention_expires_at_idx" ON "found_items"("retention_expires_at");

-- CreateIndex
CREATE INDEX "found_items_created_at_idx" ON "found_items"("created_at");

-- CreateIndex
CREATE INDEX "item_images_lost_item_id_idx" ON "item_images"("lost_item_id");

-- CreateIndex
CREATE INDEX "item_images_found_item_id_idx" ON "item_images"("found_item_id");

-- AddForeignKey
ALTER TABLE "lost_items" ADD CONSTRAINT "lost_items_reporter_id_fkey" FOREIGN KEY ("reporter_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lost_items" ADD CONSTRAINT "lost_items_location_id_fkey" FOREIGN KEY ("location_id") REFERENCES "campus_locations"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "found_items" ADD CONSTRAINT "found_items_finder_id_fkey" FOREIGN KEY ("finder_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "found_items" ADD CONSTRAINT "found_items_acknowledged_by_id_fkey" FOREIGN KEY ("acknowledged_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "found_items" ADD CONSTRAINT "found_items_location_id_fkey" FOREIGN KEY ("location_id") REFERENCES "campus_locations"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "item_images" ADD CONSTRAINT "item_images_lost_item_id_fkey" FOREIGN KEY ("lost_item_id") REFERENCES "lost_items"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "item_images" ADD CONSTRAINT "item_images_found_item_id_fkey" FOREIGN KEY ("found_item_id") REFERENCES "found_items"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "item_images" ADD CONSTRAINT "item_images_uploaded_by_id_fkey" FOREIGN KEY ("uploaded_by_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
