-- DropIndex
DROP INDEX "Resource_userId_title_type_key";

-- Create partial unique index
CREATE UNIQUE INDEX "Resource_active_unique_idx"
ON "Resource" ("projectId", "title", "type")
WHERE "deletedAt" IS NULL;