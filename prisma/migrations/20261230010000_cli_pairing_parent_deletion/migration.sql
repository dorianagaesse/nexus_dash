-- An approved pairing needs both parents for its entire lifetime. Remove the
-- short-lived request with either parent, preserving the decision check.
ALTER TABLE "AgentCliPairingRequest"
  DROP CONSTRAINT "AgentCliPairingRequest_approvedByUserId_fkey",
  DROP CONSTRAINT "AgentCliPairingRequest_approvedDeviceId_fkey",
  ADD CONSTRAINT "AgentCliPairingRequest_approvedByUserId_fkey"
    FOREIGN KEY ("approvedByUserId") REFERENCES "User"("id")
    ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT "AgentCliPairingRequest_approvedDeviceId_fkey"
    FOREIGN KEY ("approvedDeviceId") REFERENCES "AgentRuntimeDevice"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;
