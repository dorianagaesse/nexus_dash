import { endpoint, json, boundedBody } from "@/lib/mcp/http";
import { exchange, ensure, quota } from "@/lib/services/mcp/access";
export function POST(request: Request) {
  return endpoint(request, "token", async (c) => {
    const params = new URLSearchParams(
      await boundedBody(request, "application/x-www-form-urlencoded")
    );
    ensure(
      [...params.keys()].every((k) => params.getAll(k).length === 1),
      "invalid_request"
    );
    await quota("token:client:" + params.get("client_id"), 300);
    return json(await exchange(params, c));
  });
}
