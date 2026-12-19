import { readFileSync } from "node:fs";

const packageJson = JSON.parse(
  readFileSync(new URL("../package.json", import.meta.url), "utf8")
);

export const ND_CLI_VERSION_HEADER = "x-nexusdash-cli-version";
export const CLI_VERSION = String(packageJson.version ?? "0.0.0");

const SEMVER_PATTERN = /^v?(\d+)\.(\d+)\.(\d+)(?:[-+].*)?$/;

export function parseSemver(version) {
  if (typeof version !== "string") {
    return null;
  }
  const match = version.trim().match(SEMVER_PATTERN);
  if (!match) {
    return null;
  }
  return {
    major: Number.parseInt(match[1], 10),
    minor: Number.parseInt(match[2], 10),
    patch: Number.parseInt(match[3], 10),
  };
}

export function isNewerCliVersion(serverVersion, localVersion = CLI_VERSION) {
  const server = parseSemver(serverVersion);
  const local = parseSemver(localVersion);
  if (!server || !local) {
    return false;
  }
  if (server.major !== local.major) {
    return server.major > local.major;
  }
  if (server.minor !== local.minor) {
    return server.minor > local.minor;
  }
  return server.patch > local.patch;
}

export function formatStaleCliNotice(
  serverVersion,
  origin,
  localVersion = CLI_VERSION
) {
  const cleanOrigin = String(origin ?? "").replace(/\/+$/, "");
  return `Notice: NexusDash server ships nd v${String(serverVersion).trim()} (installed: v${localVersion}). Update with: npm install -g ${cleanOrigin}/api/cli/nd.tgz`;
}
