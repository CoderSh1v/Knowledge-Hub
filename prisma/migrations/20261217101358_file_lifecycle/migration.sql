BEGIN;

-- CreateEnum
CREATE TYPE "FileStatus" AS ENUM (
    'PENDING',
    'ATTACHED',
    'DELETING'
);

-- DropForeignKey
ALTER TABLE "File"
DROP CONSTRAINT "File_resourceId_fkey";

-- Add new columns and make resourceId optional
ALTER TABLE "File"
ADD COLUMN "status" "FileStatus" NOT NULL DEFAULT 'PENDING',
ADD COLUMN "userId" TEXT,
ALTER COLUMN "resourceId" DROP NOT NULL;

-- Backfill ownership and status for existing files
UPDATE "File" AS f
SET
    "userId" = r."userId",
    "status" = 'ATTACHED'
FROM "Resource" AS r
WHERE f."resourceId" = r."id";

-- Enforce required ownership
ALTER TABLE "File"
ALTER COLUMN "userId" SET NOT NULL;

-- Remove redundant non-unique indexes
DROP INDEX "File_resourceId_idx";
DROP INDEX "File_publicId_idx";

-- Create non-unique userId index
CREATE INDEX "File_userId_idx"
ON "File"("userId");

-- Restore optional Resource relationship
ALTER TABLE "File"
ADD CONSTRAINT "File_resourceId_fkey"
FOREIGN KEY ("resourceId")
REFERENCES "Resource"("id")
ON DELETE SET NULL
ON UPDATE CASCADE;

-- Add User relationship
ALTER TABLE "File"
ADD CONSTRAINT "File_userId_fkey"
FOREIGN KEY ("userId")
REFERENCES "User"("id")
ON DELETE RESTRICT
ON UPDATE CASCADE;

COMMIT;