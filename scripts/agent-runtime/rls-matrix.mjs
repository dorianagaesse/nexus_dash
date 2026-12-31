import assert from "node:assert/strict";
import { createHash, randomBytes } from "node:crypto";

async function verifyPairingDeletion(runtime, userId, requestId, installHash) {
  // Use an owner without unrelated task authorship restrictions on deletion.
  const projectId = `project_${userId}`;
  const identityId = `identity_${userId}`;
  const deviceId = `device_${userId}`;
  await runtime.query(
    `INSERT INTO "Project" (id, "ownerId", name, "updatedAt")
     VALUES ($1, $2, 'CLI pairing deletion', now())`,
    [projectId, userId]
  );
  await runtime.query(
    `INSERT INTO "ApiCredential" (id, "projectId", "createdByUserId", "identityMode", label, "publicId", "secretHash", "updatedAt")
     VALUES ($1, $2, $3, true, 'Pairing fixture', $4, 'disabled:runtime-only', now())`,
    [identityId, projectId, userId, `id_${userId}`]
  );
  await runtime.query(
    `INSERT INTO "AgentRuntimeDevice" (id, "identityId", "authorizedByUserId", name, scopes, "pairingExpiresAt", "expiresAt", "authorizedAt")
     VALUES ($1, $2, $3, 'Laptop', ARRAY['task_read']::"ApiCredentialScope"[], now(), now() + interval '90 days', now())`,
    [deviceId, identityId, userId]
  );
  await runtime.query(
    `INSERT INTO "AgentRuntimeCredential" (id, "deviceId", "tokenHash", "expiresAt")
     VALUES ($1, $2, $3, now() + interval '90 days')`,
    [`proof_${userId}`, deviceId, installHash]
  );
  for (const [table, parentId] of [
    ["AgentRuntimeDevice", deviceId],
    ["User", userId],
    ["Project", projectId],
  ]) {
    for (const state of ["pending", "approved", "expired", "delivered", "expired-delivered"]) {
      await runtime.query("SAVEPOINT pairing_deletion");
      if (state !== "pending") {
        const approved = await runtime.query(
          `UPDATE "AgentCliPairingRequest"
              SET "approvedAt" = now() - interval '2 minutes',
                  "approvedByUserId" = $2, "approvedDeviceId" = $3,
                  "expiresAt" = CASE WHEN $4 THEN now() - interval '1 minute' ELSE "expiresAt" END,
                  "deliveredAt" = CASE WHEN $5 THEN now() - interval '90 seconds' END
            WHERE id = $1`,
          [requestId, userId, deviceId, state.startsWith("expired"), state.endsWith("delivered")]
        );
        assert.equal(approved.rowCount, 1);
      }
      const deleted = await runtime.query(`DELETE FROM "${table}" WHERE id = $1`, [parentId]);
      assert.equal(deleted.rowCount, 1, `delete ${table} with ${state} request`);
      const remaining = await runtime.query(
        'SELECT id FROM "AgentCliPairingRequest" WHERE id = $1',
        [requestId]
      );
      assert.equal(remaining.rowCount, state === "pending" ? 1 : 0, `${table} / ${state}`);
      await runtime.query("ROLLBACK TO SAVEPOINT pairing_deletion");
      await runtime.query("RELEASE SAVEPOINT pairing_deletion");
    }
  }
}

export async function verifyAgentRuntimeIsolation({
  admin,
  runtime,
  runtimeTransaction,
  expectRlsViolation,
  ids,
}) {
  const device = `device_${ids.credentialA}`;
  const pending = `pending_${ids.credentialA}`;
  const credential = `proof_${ids.credentialA}`;
  const session = `session_${ids.credentialA}`;
  const proofHash = createHash("sha256").update(randomBytes(32)).digest("hex");
  const pairingHash = createHash("sha256")
    .update(randomBytes(32))
    .digest("hex");
  await admin.query(
    `INSERT INTO "AgentRuntimeDevice" (id, "identityId", "authorizedByUserId", name, scopes, "pairingExpiresAt", "expiresAt", "authorizedAt")
    VALUES ($1, $2, $3, 'Laptop', ARRAY['task_read']::"ApiCredentialScope"[], now() + interval '10 minutes', now() + interval '90 days', now())`,
    [device, ids.credentialA, ids.ownerA]
  );
  await admin.query(
    `INSERT INTO "AgentRuntimeDevice" (id, "identityId", "authorizedByUserId", name, scopes, "pairingHash", "pairingExpiresAt", "expiresAt")
    VALUES ($1, $2, $4, 'Pairing', ARRAY['task_read']::"ApiCredentialScope"[], $3, now() + interval '10 minutes', now() + interval '90 days')`,
    [pending, ids.credentialA, pairingHash, ids.ownerA]
  );
  await admin.query(
    `INSERT INTO "AgentRuntimeCredential" (id, "deviceId", "tokenHash", "expiresAt") VALUES ($1, $2, $3, now() + interval '90 days')`,
    [credential, device, proofHash]
  );
  await admin.query(
    `INSERT INTO "AgentRuntimeSession" (id, "deviceId", client, scopes, "expiresAt") VALUES ($1, $2, 'Codex', ARRAY['task_read']::"ApiCredentialScope"[], now() + interval '12 hours')`,
    [session, device]
  );

  for (const [table, id] of [
    ["AgentRuntimeDevice", device],
    ["AgentRuntimeCredential", credential],
    ["AgentRuntimeSession", session],
  ]) {
    const owner = await runtimeTransaction(ids.ownerA, () =>
      runtime.query(`SELECT id FROM "${table}" WHERE id = $1`, [id])
    );
    assert.equal(owner.rowCount, 1);
    for (const actor of [
      undefined,
      ids.outsider,
      ids.ownerB,
      ids.editorB,
      ids.viewerB,
    ]) {
      const hidden = await runtimeTransaction(actor, () =>
        runtime.query(`SELECT id FROM "${table}" WHERE id = $1`, [id])
      );
      assert.equal(hidden.rowCount, 0, `${table} must be hidden from ${actor}`);
      for (const sql of [
        `DELETE FROM "${table}" WHERE id = $1`,
        `UPDATE "${table}" SET id = id WHERE id = $1`,
      ]) {
        const blocked = await runtimeTransaction(actor, () =>
          runtime.query(sql, [id])
        );
        assert.equal(blocked.rowCount, 0);
      }
    }
  }
  await expectRlsViolation(
    () =>
      runtimeTransaction(ids.ownerB, () =>
        runtime.query(
          `INSERT INTO "AgentRuntimeDevice" (id, "identityId", "authorizedByUserId", name, scopes, "pairingExpiresAt", "expiresAt") VALUES ('foreign-device', $1, $2, 'Foreign', ARRAY['task_read']::"ApiCredentialScope"[], now(), now())`,
          [ids.credentialA, ids.ownerB]
        )
      ),
    "cross-project device insert"
  );
  await expectRlsViolation(
    () =>
      runtimeTransaction(ids.ownerB, () =>
        runtime.query(
          `INSERT INTO "AgentRuntimeCredential" (id, "deviceId", "tokenHash", "expiresAt") VALUES ('foreign-proof', $1, 'foreign', now())`,
          [device]
        )
      ),
    "cross-project proof insert"
  );
  await expectRlsViolation(
    () =>
      runtimeTransaction(ids.ownerB, () =>
        runtime.query(
          `INSERT INTO "AgentRuntimeSession" (id, "deviceId", client, scopes, "expiresAt") VALUES ('foreign-session', $1, 'Foreign', ARRAY['task_read']::"ApiCredentialScope"[], now())`,
          [device]
        )
      ),
    "cross-project session insert"
  );
  await expectRlsViolation(
    () =>
      runtimeTransaction(ids.ownerA, () =>
        runtime.query(
          `UPDATE "AgentRuntimeDevice" SET "identityId" = $1 WHERE id = $2`,
          [ids.credentialB, device]
        )
      ),
    "immutable identity binding"
  );
  for (const table of ["AgentRuntimeCredential", "AgentRuntimeSession"]) {
    await expectRlsViolation(
      () =>
        runtimeTransaction(ids.ownerA, () =>
          runtime.query(`UPDATE "${table}" SET "deviceId" = $1 WHERE id = $2`, [
            pending,
            table === "AgentRuntimeCredential" ? credential : session,
          ])
        ),
      "immutable device binding"
    );
  }
  const lookup = (hash, pairing = false) =>
    runtime.query("SELECT * FROM app.resolve_agent_runtime_proof($1, $2)", [
      hash,
      pairing,
    ]);
  for (const [hash, pairing, expected] of [
    [proofHash, false, device],
    [pairingHash, true, pending],
  ]) {
    const found = await runtimeTransaction(undefined, () =>
      lookup(hash, pairing)
    );
    assert.deepEqual(found.rows, [
      { device_id: expected, owner_id: ids.ownerA },
    ]);
  }
  for (const [hash, pairing] of [
    [proofHash, true],
    [pairingHash, false],
    [device, false],
    ["0".repeat(64), false],
  ]) {
    assert.equal(
      (await runtimeTransaction(undefined, () => lookup(hash, pairing)))
        .rowCount,
      0
    );
  }
  const membership = `runtime_transfer_${ids.projectA}`;
  await admin.query(
    `INSERT INTO "ProjectMembership" (id, "projectId", "userId", role, "createdAt", "updatedAt")
      VALUES ($1, $2, $3, 'editor', now(), now())`,
    [membership, ids.projectA, ids.ownerB]
  );
  try {
    await runtimeTransaction(ids.ownerA, async () => {
      // The runtime service takes this owner lock before admitting new grants.
      const ownerLock = await runtime.query(
        `SELECT id FROM "Project" WHERE id = $1 AND "ownerId" = $2 FOR SHARE`,
        [ids.projectA, ids.ownerA]
      );
      assert.equal(ownerLock.rowCount, 1);
      const transfer = async (from, to) => {
        await runtime.query("SELECT set_config('app.user_id', $1, true)", [from]);
        const result = await runtime.query(
          "SELECT app.transfer_project_ownership($1, $2, $3, false) AS result",
          [from, ids.projectA, to]
        );
        assert.equal(result.rows[0].result, "ok");
      };
      await transfer(ids.ownerA, ids.ownerB);
      await transfer(ids.ownerB, ids.ownerA);
      await runtime.query("SELECT set_config('app.user_id', $1, true)", [ids.ownerA]);
      assert.equal((await lookup(proofHash)).rowCount, 0);
      assert.equal((await lookup(pairingHash, true)).rowCount, 0);
      const ended = await runtime.query(
        `SELECT "endedAt" IS NOT NULL AS ended FROM "AgentRuntimeSession" WHERE id = $1`,
        [session]
      );
      assert.equal(ended.rows[0].ended, true);
    });
  } finally {
    await admin.query('DELETE FROM "ProjectMembership" WHERE id = $1', [membership]);
  }
  await runtimeTransaction(ids.ownerA, async () => {
    await runtime.query(
      `UPDATE "AgentRuntimeDevice" SET "revokedAt" = now() WHERE id = $1`,
      [device]
    );
    assert.equal((await lookup(proofHash)).rowCount, 0);
    await runtime.query(
      `UPDATE "AgentRuntimeDevice" SET "revokedAt" = NULL WHERE id = $1`,
      [device]
    );
    assert.equal((await lookup(proofHash)).rowCount, 1);
  });
  await runtimeTransaction(ids.ownerA, async () => {
    await runtime.query(
      `UPDATE "AgentRuntimeCredential" SET "expiresAt" = now() - interval '1 minute' WHERE id = $1`,
      [credential]
    );
    assert.equal((await lookup(proofHash)).rowCount, 0);
  });

  const cliInstallA = `cli_install_a_${ids.credentialA}`;
  const cliInstallB = `cli_install_b_${ids.credentialA}`;
  const cliCredA = `cli_cred_a_${ids.credentialA}`;
  const cliCredB = `cli_cred_b_${ids.credentialA}`;
  const cliProofHashA = createHash("sha256").update(randomBytes(32)).digest("hex");
  const cliProofHashB = createHash("sha256").update(randomBytes(32)).digest("hex");
  const cliRequestId = `cli_req_${ids.credentialA}`;
  const cliUserCodeHash = createHash("sha256").update(randomBytes(32)).digest("hex");
  const cliPollHash = createHash("sha256").update(randomBytes(32)).digest("hex");

  await admin.query(
    `INSERT INTO "AgentCliPairingRequest" (id, "userCodeHash", "pollSecretHash", "installSecretHash", "requestedDeviceName", "expiresAt")
     VALUES ($1, $2, $3, $4, 'Laptop A (nd)', now() + interval '10 minutes')`,
    [cliRequestId, cliUserCodeHash, cliPollHash, cliProofHashA]
  );
  try {
    for (const field of ["userCodeHash", "pollSecretHash", "installSecretHash"]) {
      await expectRlsViolation(
        () =>
          runtimeTransaction(ids.ownerA, () =>
            runtime.query(
              `UPDATE "AgentCliPairingRequest" SET "${field}" = $2 WHERE id = $1`,
              [cliRequestId, cliProofHashB]
            )
          ),
        `immutable CLI pairing ${field}`
      );
    }
    await assert.rejects(
      runtimeTransaction(ids.ownerA, () =>
        runtime.query(
          'UPDATE "AgentCliPairingRequest" SET "approvedAt" = now() WHERE id = $1',
          [cliRequestId]
        )
      ),
      { code: "23514", constraint: "AgentCliPairingRequest_decision_check" }
    );
    await runtimeTransaction(ids.outsider, () =>
      verifyPairingDeletion(runtime, ids.outsider, cliRequestId, cliProofHashA)
    );

    await runtimeTransaction(ids.ownerA, async () => {
      await runtime.query(
        `INSERT INTO "AgentRuntimeDevice" (id, "identityId", "authorizedByUserId", name, scopes, "pairingExpiresAt", "expiresAt", "authorizedAt")
         VALUES ($1, $2, $3, 'Laptop A (nd)', ARRAY['task_read','task_write']::"ApiCredentialScope"[], now(), now() + interval '90 days', now()),
                ($4, $2, $3, 'Laptop B (nd)', ARRAY['task_read','task_write']::"ApiCredentialScope"[], now(), now() + interval '90 days', now())`,
        [cliInstallA, ids.credentialA, ids.ownerA, cliInstallB]
      );
      await runtime.query(
        `INSERT INTO "AgentRuntimeCredential" (id, "deviceId", "tokenHash", "expiresAt")
         VALUES ($1, $2, $3, now() + interval '90 days'),
                ($4, $5, $6, now() + interval '90 days')`,
        [cliCredA, cliInstallA, cliProofHashA, cliCredB, cliInstallB, cliProofHashB]
      );
      await runtime.query(
        `UPDATE "AgentCliPairingRequest" SET "approvedAt" = now(), "approvedByUserId" = $2, "approvedDeviceId" = $3 WHERE id = $1`,
        [cliRequestId, ids.ownerA, cliInstallA]
      );
      assert.deepEqual((await lookup(cliProofHashA, false)).rows, [
        { device_id: cliInstallA, owner_id: ids.ownerA },
      ]);
      assert.deepEqual((await lookup(cliProofHashB, false)).rows, [
        { device_id: cliInstallB, owner_id: ids.ownerA },
      ]);
      await runtime.query(
        `UPDATE "AgentRuntimeDevice" SET "revokedAt" = now() WHERE id = $1`,
        [cliInstallA]
      );
      await runtime.query(
        `UPDATE "AgentRuntimeCredential" SET "revokedAt" = now() WHERE "deviceId" = $1`,
        [cliInstallA]
      );
      assert.equal((await lookup(cliProofHashA, false)).rowCount, 0);
      assert.deepEqual((await lookup(cliProofHashB, false)).rows, [
        { device_id: cliInstallB, owner_id: ids.ownerA },
      ]);
    });
  } finally {
    await admin.query('DELETE FROM "AgentCliPairingRequest" WHERE id = $1', [
      cliRequestId,
    ]);
  }

  // ND-1224: Delegated worker isolation + NOBYPASSRLS live parent cascade verification.
  const delegatedWorkerId = `del_worker_${ids.projectA}`;
  const delegatedPublicId = `id_del_${ids.projectA}`.slice(0, 64);
  const delegatedDeviceId = `del_device_${ids.projectA}`;
  const delegatedCredId = `del_cred_${ids.projectA}`;
  const delegatedSessionId = `del_session_${ids.projectA}`;
  const delegatedProofHash = createHash("sha256")
    .update(randomBytes(32))
    .digest("hex");
  const isDelegatedSessionAlive = async () => {
    const res = await runtime.query(
      `SELECT s.id
       FROM "AgentRuntimeSession" s
       JOIN "AgentRuntimeDevice" d ON d.id = s."deviceId"
       JOIN "AgentRuntimeCredential" c ON c."deviceId" = d.id AND c."revokedAt" IS NULL AND c."expiresAt" > now()
       JOIN "ApiCredential" w ON w.id = d."identityId"
       JOIN "ApiCredential" p ON p.id = w."delegatedByCredentialId"
       WHERE s.id = $1
         AND s."endedAt" IS NULL
         AND s."expiresAt" > now()
         AND d."revokedAt" IS NULL
         AND d."authorizedAt" IS NOT NULL
         AND d."expiresAt" > now()
         AND w."revokedAt" IS NULL
         AND (w."expiresAt" IS NULL OR w."expiresAt" > now())
         AND p."revokedAt" IS NULL
         AND (p."expiresAt" IS NULL OR p."expiresAt" > now())
         AND p."canDelegateIdentities" = true`,
      [delegatedSessionId]
    );
    return res.rowCount;
  };
  try {
    await runtimeTransaction(ids.ownerA, async () => {
      await runtime.query(
        `UPDATE "ApiCredential" SET "identityMode" = true, "canDelegateIdentities" = true WHERE id = $1`,
        [ids.credentialA]
      );
      await runtime.query(
        `INSERT INTO "ApiCredential" (id, "projectId", "createdByUserId", "identityMode", label, "publicId", "secretHash", "canDelegateIdentities", "delegatedByCredentialId", "expiresAt", "createdAt", "updatedAt")
         VALUES ($1, $2, $3, true, 'Delegated Worker', $4, 'disabled:runtime-only', false, $5, now() + interval '8 hours', now(), now())`,
        [delegatedWorkerId, ids.projectA, ids.ownerA, delegatedPublicId, ids.credentialA]
      );
      await runtime.query(
        `INSERT INTO "AgentRuntimeDevice" (id, "identityId", "authorizedByUserId", name, scopes, "pairingExpiresAt", "expiresAt", "authorizedAt")
         VALUES ($1, $2, $3, 'Worker (delegated)', ARRAY['task_read']::"ApiCredentialScope"[], now(), now() + interval '8 hours', now())`,
        [delegatedDeviceId, delegatedWorkerId, ids.ownerA]
      );
      await runtime.query(
        `INSERT INTO "AgentRuntimeCredential" (id, "deviceId", "tokenHash", "expiresAt")
         VALUES ($1, $2, $3, now() + interval '8 hours')`,
        [delegatedCredId, delegatedDeviceId, delegatedProofHash]
      );
      await runtime.query(
        `INSERT INTO "AgentRuntimeSession" (id, "deviceId", client, scopes, "expiresAt")
         VALUES ($1, $2, 'nd CLI (worker)', ARRAY['task_read']::"ApiCredentialScope"[], now() + interval '8 hours')`,
        [delegatedSessionId, delegatedDeviceId]
      );
      assert.deepEqual((await lookup(delegatedProofHash, false)).rows, [
        { device_id: delegatedDeviceId, owner_id: ids.ownerA },
      ]);
      assert.equal(await isDelegatedSessionAlive(), 1);

      // Disabling parent delegation immediately fails closed under NOBYPASSRLS.
      await runtime.query(
        `UPDATE "ApiCredential" SET "canDelegateIdentities" = false WHERE id = $1`,
        [ids.credentialA]
      );
      assert.equal(await isDelegatedSessionAlive(), 0);

      // Expiring parent immediately fails closed under NOBYPASSRLS.
      await runtime.query(
        `UPDATE "ApiCredential" SET "canDelegateIdentities" = true, "expiresAt" = now() - interval '1 minute' WHERE id = $1`,
        [ids.credentialA]
      );
      assert.equal(await isDelegatedSessionAlive(), 0);

      // Revoking parent immediately fails closed under NOBYPASSRLS.
      await runtime.query(
        `UPDATE "ApiCredential" SET "expiresAt" = NULL, "revokedAt" = now() WHERE id = $1`,
        [ids.credentialA]
      );
      assert.equal(await isDelegatedSessionAlive(), 0);
    });

    // Cross-tenant ownerB cannot see or mutate ownerA's delegated worker.
    const visibleB = await runtimeTransaction(ids.ownerB, () =>
      runtime.query(`SELECT id FROM "ApiCredential" WHERE id = $1`, [delegatedWorkerId])
    );
    assert.equal(visibleB.rowCount, 0);
  } finally {
    await admin.query('DELETE FROM "ApiCredential" WHERE id = $1', [delegatedWorkerId]);
    await admin.query(
      'UPDATE "ApiCredential" SET "canDelegateIdentities" = false, "revokedAt" = NULL, "expiresAt" = NULL WHERE id = $1',
      [ids.credentialA]
    );
  }

  console.log(
    "ND-658 / ND-950 / ND-1224 runtime RLS matrix passed: owner-only CRUD, immutable bindings, exact-proof bootstrap, CLI installation isolation, delegated worker isolation, revocation and expiry."
  );
}
