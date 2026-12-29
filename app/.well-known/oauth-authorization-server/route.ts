import { endpoint, json } from "@/lib/mcp/http";
import { serverMetadata } from "@/lib/mcp/oauth";
export function GET(request: Request) {
  return endpoint(request, "issuer", (config) => json(serverMetadata(config)));
}
