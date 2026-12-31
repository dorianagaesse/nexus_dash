import { endpoint, json, boundedBody } from "@/lib/mcp/http";
import { revoke, ensure, quota } from "@/lib/services/mcp/access";
export function POST(request: Request) {
  return endpoint(request, "revoke", async (c) => {
    const params = new URLSearchParams(
      await boundedBody(request, "application/x-www-form-urlencoded")
    );
    ensure(
      [...params.keys()].every((k) => params.getAll(k).length === 1),
      "invalid_request"
    );
    await quota("revoke:client:" + params.get("client_id"), 300);
    await revoke(params, c);
    return json({});
  });
}
