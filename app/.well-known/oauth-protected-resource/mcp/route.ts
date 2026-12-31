import { endpoint, json } from "@/lib/mcp/http";
import { resourceMetadata } from "@/lib/mcp/oauth";
export function GET(request: Request) {
  return endpoint(request, "resource", (config) => json(resourceMetadata(config)));
}
