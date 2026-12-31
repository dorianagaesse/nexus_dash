# Direct upload cleanup across transaction timeouts

Proposed in PR #752 for task and context card attachments.

PostgreSQL releases transaction locks when Prisma rolls back. An object
storage request can still be in flight when that happens. A retry can
then finalize an attachment before the first request deletes its bytes.
Session locks are unsuitable because production uses transaction pooling.

Finalize and cleanup take the same transaction lock per storage key and
read the parent, attachment count and cleanup state together. This includes
task comment drafts. Storage metadata can be read under the lock, but every
storage deletion requires a committed cleanup claim. Errors during database
writes roll the transaction back. A client can request cleanup again after
an ambiguous response.

Each claim stores the key digest and links to exactly one task or context
card. Missing objects need no new claim. Cleanup of an existing object
retires its key until deletion of the parent cascades to the claim. A
successful SDK call can include a retry while an earlier DELETE is still
in flight. A signed PUT can also recreate the object. Keeping the claim
prevents that earlier DELETE from destroying a newly saved attachment.
Retries reuse the claim and delete the object if it is still present.
Replacement uploads use fresh keys.

## Rollout and rollback

Apply the additive migration before deploying the new handlers. Verify the
runtime role can select and insert claims and cannot update or delete them.
For a custom runtime role, apply the same grants and revocations as for
`app_runtime` in the migration.

Drain requests to the old direct upload handlers before switching traffic.
Older handlers ignore cleanup claims, so avoid running both versions against
the same storage and database. For rollback, pause direct uploads and drain
requests before switching versions. Keep the table and claims intact. Use a
version that honors the claims before re-enabling direct uploads.
