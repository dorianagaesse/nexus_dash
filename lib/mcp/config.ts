import { getOptionalServerEnv as env } from "@/lib/env.server";

export const readScopes = [
  "project:read",
  "task:read",
  "epic:read",
  "context:read",
  "roadmap:read",
  "meeting:read",
] as const;
export type ConnectorConfig = {
  origin: string;
  resource: string;
  writes: boolean;
  scopes: string[];
  pilot?: string;
};
export function connectorConfig(): ConnectorConfig | null {
  const origin = env("ND_MCP_ORIGIN");
  const mode = env("ND_MCP_MODE");
  if (!origin || (mode !== "read" && mode !== "write" && mode !== "chat")) return null;
  try {
    const u = new URL(origin);
    if (
      u.origin !== origin ||
      (u.protocol !== "https:" &&
        !(!env("VERCEL") && /^http:\/\/(127\.0\.0\.1|localhost):\d+$/.test(origin)))
    )
      return null;
    const pilot = env("ND_MCP_PILOT_USER") ?? undefined;
    if (env("VERCEL") || env("VERCEL_ENV")) {
      const revision = env("COMMIT_SHA") ?? env("VERCEL_GIT_COMMIT_SHA");
      if (
        !pilot ||
        !revision ||
        revision !== env("ND_MCP_REVISION") ||
        !env("VERCEL_ENV") ||
        env("ND_MCP_ENV") !== env("VERCEL_ENV") ||
        u.protocol !== "https:"
      )
        return null;
      if (env("VERCEL_ENV") === "preview" && origin !== env("PREVIEW_AUTH_ORIGIN")) return null;
    }
    if (mode === "chat" && (env("VERCEL") || env("VERCEL_ENV")) && env("VERCEL_ENV") !== "preview")
      return null;
    const writes = mode === "write";
    return {
      pilot,
      origin,
      resource: origin + "/mcp",
      writes,
      scopes: [
        ...readScopes,
        ...(writes ? ["task:write"] : mode === "chat" ? ["task:execute"] : []),
        "offline_access",
      ],
    };
  } catch {
    return null;
  }
}
