import { createHash, randomBytes } from "node:crypto";
import { parseFlags, renderJson, repeatedFlag } from "../args.mjs";
import {
  grantVaultKey,
  readProfile,
  resolveProfileName,
  sessionVaultKey,
  writeProfile,
} from "../profiles.mjs";

const DELEGATE_HELP = `Usage:
  nd delegate --name WORKER_NAME --as TARGET_PROFILE --scopes s1,s2 [--ttl 8h] [--label LABEL] [--device-name NAME] [--allow-done] [--replace] [--profile ORCHESTRATOR_PROFILE] [--json]

Mints a short-lived, strictly narrower worker identity from an orchestrator identity
and stores its isolated local profile + OS-vault grant under TARGET_PROFILE.
Run the worker with: ND_PROFILE=<TARGET_PROFILE> <client> or nd --profile <TARGET_PROFILE> ...`;

const sha256Hex = (value) =>
  createHash("sha256").update(value).digest("hex");

export function parseTtlSeconds(raw) {
  if (raw === undefined) {
    return undefined;
  }
  const value = String(raw).trim().toLowerCase();
  const match = value.match(/^(\d+)\s*(s|m|h)?$/);
  if (!match) {
    throw new Error(
      `Invalid --ttl "${raw}". Use seconds or a duration like 30m, 4h, or 24h (between 5m and 24h).`
    );
  }
  const amount = Number.parseInt(match[1], 10);
  const unit = match[2] ?? "s";
  const multiplier = unit === "h" ? 3600 : unit === "m" ? 60 : 1;
  const seconds = amount * multiplier;
  if (seconds < 300 || seconds > 86_400) {
    throw new Error(
      `--ttl must be between 5m (300s) and 24h (86400s); got "${raw}".`
    );
  }
  return seconds;
}

export async function runDelegateCommand(args, context) {
  const { flags, positionals } = parseFlags(args, {
    booleans: ["allow-done", "replace", "json"],
    strings: ["name", "as", "ttl", "device-name", "profile"],
    arrays: ["scopes", "label"],
  });

  if (flags.help || (!flags.name && !flags.as && positionals.length === 0)) {
    context.writeOut(DELEGATE_HELP);
    return 0;
  }

  if (positionals.length > 0) {
    throw new Error(`Unexpected argument "${positionals[0]}" for nd delegate`);
  }

  const name = flags.name?.trim();
  if (!name) {
    throw new Error("--name is required: nd delegate --name WORKER_NAME --as TARGET_PROFILE");
  }

  const targetProfileRaw = flags.as?.trim();
  if (!targetProfileRaw) {
    throw new Error("--as is required: nd delegate --name WORKER_NAME --as TARGET_PROFILE");
  }

  const orchestratorProfileName = resolveProfileName(flags.profile);
  const targetProfileName = resolveProfileName(targetProfileRaw);
  if (targetProfileName === orchestratorProfileName && !flags.replace) {
    throw new Error(
      `Refusing to overwrite orchestrator profile "${orchestratorProfileName}". Choose a distinct "--as <worker-profile>" name or pass "--replace".`
    );
  }

  let existingTarget = null;
  try {
    existingTarget = await readProfile(targetProfileName, {
      homeDir: context.homeDir,
    });
  } catch (error) {
    if (!flags.replace) {
      throw error;
    }
  }
  if (existingTarget && !flags.replace) {
    throw new Error(
      `Profile "${targetProfileName}" already exists (${existingTarget.identityName}). Pass "--replace" to overwrite it or choose a different "--as" profile.`
    );
  }

  const scopes = repeatedFlag(flags, "scopes");
  if (!scopes?.length) {
    throw new Error(
      "--scopes is required and must be a strict subset of the orchestrator's scopes (for example --scopes project:read,task:read)"
    );
  }
  const descriptiveLabels = repeatedFlag(flags, "label");
  const ttlSeconds = parseTtlSeconds(flags.ttl);

  const installSecret = randomBytes(32).toString("base64url");
  const installSecretHash = sha256Hex(installSecret);

  const body = {
    name,
    installSecretHash,
    scopes,
    ...(flags["device-name"]?.trim()
      ? { deviceName: flags["device-name"].trim() }
      : {}),
    ...(descriptiveLabels?.length ? { descriptiveLabels } : {}),
    ...(ttlSeconds !== undefined ? { ttlSeconds } : {}),
    ...(flags["allow-done"] ? { canMoveTasksToDone: true } : {}),
  };

  const result = await context.requestFor(flags.profile)({
    method: "POST",
    path: "agent-identities/delegate",
    body,
  });

  const delegatedIdentity = result.data?.identity;
  const delegatedDevice = result.data?.device;
  if (!delegatedIdentity?.id || !delegatedDevice?.id) {
    throw new Error("Server returned an incomplete delegation response");
  }

  const nextProfile = {
    profile: targetProfileName,
    origin: result.profileMeta.origin,
    projectId: delegatedIdentity.projectId ?? result.profileMeta.projectId,
    projectName:
      delegatedIdentity.projectName ?? result.profileMeta.projectName,
    identityId: delegatedIdentity.id,
    identityName: delegatedIdentity.name ?? name,
    descriptiveLabels: delegatedIdentity.descriptiveLabels ?? [],
    deviceId: delegatedDevice.id,
    deviceName: delegatedDevice.name ?? `${name} (delegated)`,
    scopes: delegatedIdentity.scopes ?? [],
    canMoveTasksToDone: Boolean(delegatedIdentity.canMoveTasksToDone),
    deviceExpiresAt:
      delegatedDevice.expiresAt ?? delegatedIdentity.expiresAt,
  };

  // Store the vault grant BEFORE committing profile metadata so a vault write
  // failure never leaves an existing profile pointing at an unauthenticated worker.
  await context.vault.write(grantVaultKey(nextProfile), installSecret);
  const savedProfile = await writeProfile(nextProfile, {
    homeDir: context.homeDir,
  });
  await context.vault.remove(sessionVaultKey(savedProfile));

  if (flags.json) {
    context.writeOut(
      renderJson({
        profile: savedProfile,
        identity: delegatedIdentity,
        device: delegatedDevice,
      })
    );
    return 0;
  }

  context.writeOut(
    `Delegated worker "${savedProfile.identityName}" (${savedProfile.identityId}) from "${delegatedIdentity.delegatedByName ?? result.profileMeta.identityName}" as profile "${savedProfile.profile}" (expires ${savedProfile.deviceExpiresAt}).`
  );
  context.writeOut(
    `Use in another terminal: ND_PROFILE=${savedProfile.profile} <client>  or  nd --profile ${savedProfile.profile} status`
  );
  return 0;
}
