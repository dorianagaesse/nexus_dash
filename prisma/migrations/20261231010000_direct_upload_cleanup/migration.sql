CREATE TABLE "DirectUploadCleanup" (
  "keyHash" VARCHAR(64) PRIMARY KEY,
  "taskId" TEXT REFERENCES "Task"(id) ON DELETE CASCADE ON UPDATE CASCADE,
  "resourceId" TEXT REFERENCES "Resource"(id) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "DirectUploadCleanup_parent_check" CHECK (num_nonnulls("taskId", "resourceId") = 1)
);
CREATE INDEX "DirectUploadCleanup_taskId_idx" ON "DirectUploadCleanup"("taskId");
CREATE INDEX "DirectUploadCleanup_resourceId_idx" ON "DirectUploadCleanup"("resourceId");

ALTER TABLE "DirectUploadCleanup" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "DirectUploadCleanup" FORCE ROW LEVEL SECURITY;

-- Parent visibility and cleanup visibility must share a snapshot, even after
-- an editor loses write access while a finalize request waits on its lock.
CREATE POLICY direct_upload_cleanup_read ON "DirectUploadCleanup" FOR SELECT
USING (
  EXISTS (SELECT 1 FROM "Task" WHERE id = "taskId")
  OR EXISTS (SELECT 1 FROM "Resource" WHERE id = "resourceId")
);
CREATE POLICY direct_upload_cleanup_insert ON "DirectUploadCleanup" FOR INSERT
WITH CHECK (
  EXISTS (SELECT 1 FROM "Task" WHERE id = "taskId"
          AND app.has_project_capability("projectId", 'task:write'))
  OR EXISTS (SELECT 1 FROM "Resource" WHERE id = "resourceId"
             AND app.has_project_capability("projectId", 'context:write'))
);

DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'app_runtime') THEN
    REVOKE UPDATE, DELETE ON "DirectUploadCleanup" FROM app_runtime;
    GRANT SELECT, INSERT ON "DirectUploadCleanup" TO app_runtime;
  END IF;
END $$;
