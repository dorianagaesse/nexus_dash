ALTER TABLE "ApiCredential"
  ADD COLUMN "canDelegateIdentities" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "delegatedByCredentialId" TEXT;

CREATE INDEX "ApiCredential_delegatedByCredentialId_idx"
  ON "ApiCredential"("delegatedByCredentialId");

ALTER TABLE "ApiCredential"
  ADD CONSTRAINT "ApiCredential_delegatedByCredentialId_fkey"
  FOREIGN KEY ("delegatedByCredentialId") REFERENCES "ApiCredential"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;
