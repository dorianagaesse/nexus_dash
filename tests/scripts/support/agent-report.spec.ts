import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { test } from "@playwright/test";
import { protectAgentReports, putSignedUpload } from "../../e2e/helpers/agent-reporting";

protectAgentReports();

// Only the reporter regression test runs this deliberately failing fixture.
test("connection reset during agent authentication", async ({ request }, testInfo) => {
  const server = createServer((req, res) => {
    if (req.method === "PUT") {
      res.writeHead(req.url === "/upload?signature=" + process.env.TEST_HEADER_MARKER ? 204 : 400);
      res.end();
    } else {
      req.socket.destroy();
    }
  });
  await new Promise<void>((ready) => server.listen(0, "127.0.0.1", ready));
  try {
    const { port } = server.address() as AddressInfo;
    await putSignedUpload({
      uploadUrl: `http://127.0.0.1:${port}/upload?signature=${process.env.TEST_HEADER_MARKER}`,
      headers: { "content-type": "text/plain" },
    }, Buffer.from("synthetic upload"));
    await request.post(`http://127.0.0.1:${port}/probe`, {
      headers: {
        Authorization: `Bearer ${process.env.TEST_HEADER_MARKER}`,
        "Proxy-Authorization": `Basic ${process.env.TEST_HEADER_MARKER}`,
        cookie: `session=${process.env.TEST_HEADER_MARKER}`,
      },
    });
  } catch (error) {
    // On retry only the failed step retains the original error.
    if (testInfo.retry) {
      // Reproduce a locator failure's snapshot without requiring a browser in Vitest.
      throw Object.assign(new Error("Authentication retry failed"), {
        matcherResult: { ariaSnapshot: `textbox: ${process.env.TEST_HEADER_MARKER}` },
      });
    }
    throw error;
  } finally {
    server.close();
  }
});
