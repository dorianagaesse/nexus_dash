import { afterEach, describe, expect, test, vi } from "vitest";

import {
  uploadFileAttachmentDirect,
  uploadFilesDirectInBackground,
} from "@/lib/direct-upload-client";

describe("direct-upload-client", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  test.each(["error", "missing attachment", "lost response"])(
    "requests cleanup exactly once on finalize %s",
    async (failure) => {
      const fetchMock = vi.fn()
        .mockResolvedValueOnce(Response.json({ upload: {
          storageKey: "card/file.pdf", uploadUrl: "/put", method: "PUT",
        } }))
        .mockResolvedValueOnce(new Response(null, { status: 204 }));
      if (failure === "lost response") {
        fetchMock.mockRejectedValueOnce(new TypeError("response lost"));
      } else {
        fetchMock.mockResolvedValueOnce(Response.json({}, { status: failure === "error" ? 500 : 200 }));
      }
      fetchMock.mockRejectedValue(new Error("cleanup unavailable"));
      vi.stubGlobal("fetch", fetchMock);

      await expect(uploadFileAttachmentDirect({
        file: new File(["pdf"], "file.pdf", { type: "application/pdf" }),
        uploadTargetUrl: "/target",
        finalizeUrl: "/finalize",
        cleanupUrl: "/cleanup",
        fallbackErrorMessage: "Failed",
      })).rejects.toThrow(failure === "lost response" ? "response lost" : "Failed");
      expect(fetchMock.mock.calls.map(([url]) => url)).toEqual(["/target", "/put", "/finalize", "/cleanup"]);
      expect(JSON.parse(fetchMock.mock.calls[3][1].body)).toEqual({ storageKey: "card/file.pdf" });
    }
  );

  test("maps upload network TypeError to actionable R2 CORS guidance", async () => {
    vi.stubGlobal("window", {
      location: {
        origin: "https://nexus-dash-wheat.vercel.app",
      },
    } as unknown as Window);

    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            upload: {
              storageKey: "task/p1/file.pdf",
              uploadUrl:
                "https://example.r2.cloudflarestorage.com/bucket/file.pdf",
              method: "PUT",
              headers: {
                "Content-Type": "application/pdf",
              },
            },
          }),
          {
            status: 200,
            headers: {
              "Content-Type": "application/json",
            },
          }
        )
      )
      .mockRejectedValueOnce(new TypeError("Failed to fetch"))
      .mockResolvedValueOnce(new Response(null, { status: 204 }));

    vi.stubGlobal("fetch", fetchMock);

    const file = new File(["pdf"], "file.pdf", { type: "application/pdf" });

    await expect(
      uploadFileAttachmentDirect({
        file,
        uploadTargetUrl: "/api/projects/p1/tasks/t1/attachments/upload-url",
        finalizeUrl: "/api/projects/p1/tasks/t1/attachments/direct",
        cleanupUrl: "/api/projects/p1/tasks/t1/attachments/direct/cleanup",
        fallbackErrorMessage: "Could not upload file attachment.",
      })
    ).rejects.toThrow(
      "Could not upload file attachment. Direct upload request failed before reaching storage for https://nexus-dash-wheat.vercel.app. This is commonly caused by missing Cloudflare R2 CORS rules. Configure the bucket to allow this origin with PUT/GET/HEAD methods and Content-Type headers."
    );

    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(fetchMock).toHaveBeenLastCalledWith(
      "/api/projects/p1/tasks/t1/attachments/direct/cleanup",
      expect.objectContaining({
        method: "POST",
      })
    );
  });

  test("falls back after cleaning up a direct upload blocked by CORS", async () => {
    const fallbackUpload = vi.fn().mockResolvedValue({ id: "fallback-attachment" });
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            upload: {
              storageKey: "task/p1/screenshot.png",
              uploadUrl: "https://example.r2.cloudflarestorage.com/screenshot.png",
              method: "PUT",
              headers: { "Content-Type": "image/png" },
            },
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        )
      )
      .mockRejectedValueOnce(new TypeError("Failed to fetch"))
      .mockResolvedValueOnce(new Response(null, { status: 204 }));
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      uploadFileAttachmentDirect<{ id: string }>({
        file: new File(["png"], "screenshot.png", { type: "image/png" }),
        uploadTargetUrl: "/upload-url",
        finalizeUrl: "/finalize",
        cleanupUrl: "/cleanup",
        fallbackErrorMessage: "Could not upload screenshot.",
        fallbackUpload,
      })
    ).resolves.toEqual({ id: "fallback-attachment" });

    expect(fetchMock).toHaveBeenLastCalledWith(
      "/cleanup",
      expect.objectContaining({ method: "POST" })
    );
    expect(fallbackUpload).toHaveBeenCalledTimes(1);
  });

  test("reports deterministic progress and failures for background direct uploads", async () => {
    const progressSnapshots: Array<{
      phase: "uploading" | "done" | "failed";
      total: number;
      completed: number;
      failed: number;
    }> = [];

    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = typeof input === "string" ? input : input.toString();

      if (url.includes("/upload-url/success")) {
        return new Response(
          JSON.stringify({
            upload: {
              storageKey: "task/p1/success.pdf",
              uploadUrl: "https://r2.example/success.pdf",
              method: "PUT",
              headers: {
                "Content-Type": "application/pdf",
              },
            },
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }

      if (url.includes("/upload-url/fail")) {
        return new Response(
          JSON.stringify({
            upload: {
              storageKey: "task/p1/fail.pdf",
              uploadUrl: "https://r2.example/fail.pdf",
              method: "PUT",
              headers: {
                "Content-Type": "application/pdf",
              },
            },
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }

      if (url === "https://r2.example/success.pdf") {
        return new Response(null, { status: 200 });
      }

      if (url === "https://r2.example/fail.pdf") {
        return new Response(null, { status: 500 });
      }

      if (url.includes("/finalize/success")) {
        return new Response(
          JSON.stringify({ attachment: { id: "att-success" } }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }

      if (url.includes("/cleanup/fail")) {
        return new Response(null, { status: 204 });
      }

      return new Response(null, { status: 404 });
    });

    vi.stubGlobal("fetch", fetchMock);

    await uploadFilesDirectInBackground({
      uploads: [
        {
          file: new File(["1"], "success.pdf", { type: "application/pdf" }),
          uploadTargetUrl: "/upload-url/success",
          finalizeUrl: "/finalize/success",
          cleanupUrl: "/cleanup/success",
          fallbackErrorMessage: "upload-failed-success",
        },
        {
          file: new File(["2"], "fail.pdf", { type: "application/pdf" }),
          uploadTargetUrl: "/upload-url/fail",
          finalizeUrl: "/finalize/fail",
          cleanupUrl: "/cleanup/fail",
          fallbackErrorMessage: "upload-failed-fail",
        },
      ],
      onProgress: (progress) => {
        progressSnapshots.push(progress);
      },
    });

    expect(progressSnapshots[0]).toEqual({
      phase: "uploading",
      total: 2,
      completed: 0,
      failed: 0,
    });
    expect(
      progressSnapshots.some(
        (snapshot) =>
          snapshot.phase === "uploading" &&
          snapshot.completed > 0 &&
          snapshot.completed < snapshot.total
      )
    ).toBe(true);
    expect(progressSnapshots.at(-1)).toEqual({
      phase: "failed",
      total: 2,
      completed: 2,
      failed: 1,
    });
    expect(fetchMock).toHaveBeenCalledWith(
      "/finalize/success",
      expect.objectContaining({ method: "POST" })
    );
    expect(fetchMock).toHaveBeenCalledWith(
      "/cleanup/fail",
      expect.objectContaining({ method: "POST" })
    );
  });

  test("uses bounded concurrency for background direct uploads", async () => {
    let inFlightUploads = 0;
    let maxInFlightUploads = 0;

    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = typeof input === "string" ? input : input.toString();

      if (url.startsWith("/upload-url/")) {
        const fileName = url.split("/").at(-1) ?? "unknown";
        return new Response(
          JSON.stringify({
            upload: {
              storageKey: `task/p1/${fileName}`,
              uploadUrl: `https://r2.example/${fileName}`,
              method: "PUT",
              headers: {
                "Content-Type": "application/pdf",
              },
            },
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }

      if (url.startsWith("https://r2.example/")) {
        inFlightUploads += 1;
        maxInFlightUploads = Math.max(maxInFlightUploads, inFlightUploads);
        await new Promise((resolve) => setTimeout(resolve, 20));
        inFlightUploads -= 1;
        return new Response(null, { status: 200 });
      }

      if (url.startsWith("/finalize/")) {
        return new Response(
          JSON.stringify({ attachment: { id: "att-success" } }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }

      return new Response(null, { status: 404 });
    });

    vi.stubGlobal("fetch", fetchMock);

    const uploads = [1, 2, 3, 4].map((index) => ({
      file: new File([`${index}`], `file-${index}.pdf`, {
        type: "application/pdf",
      }),
      uploadTargetUrl: `/upload-url/file-${index}.pdf`,
      finalizeUrl: `/finalize/file-${index}.pdf`,
      fallbackErrorMessage: "upload-failed",
    }));

    const successFiles: string[] = [];
    const finalProgress = await uploadFilesDirectInBackground({
      uploads,
      concurrency: 2,
      onItemSuccess: (file) => {
        successFiles.push(file.name);
      },
    });

    expect(finalProgress).toEqual({
      phase: "done",
      total: 4,
      completed: 4,
      failed: 0,
    });
    expect(maxInFlightUploads).toBe(2);
    expect(successFiles).toHaveLength(4);
  });
});


test("passes comment draft intent to finalization without overriding stored file identity", async () => {
  const fetchMock = vi.fn().mockResolvedValueOnce(new Response(JSON.stringify({ upload: { storageKey: "real-key", uploadUrl: "https://storage.example/upload", method: "PUT", headers: {} } })))
    .mockResolvedValueOnce(new Response(null, { status: 200 }))
    .mockResolvedValueOnce(new Response(JSON.stringify({ attachment: { id: "draft" } })));
  vi.stubGlobal("fetch", fetchMock);
  try {
    await uploadFileAttachmentDirect({ file: new File(["draft"], "draft.txt", { type: "text/plain" }), uploadTargetUrl: "/target", finalizeUrl: "/finalize", fallbackErrorMessage: "Failed", finalizeMetadata: { isCommentDraft: true, storageKey: "wrong-key" } });
    expect(JSON.parse(fetchMock.mock.calls[2][1].body)).toEqual({ isCommentDraft: true, storageKey: "real-key", name: "draft.txt", mimeType: "text/plain", sizeBytes: 5 });
  } finally { vi.unstubAllGlobals(); }
});
