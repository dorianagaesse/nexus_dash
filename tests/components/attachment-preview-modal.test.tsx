// @vitest-environment jsdom

import React from "react";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

vi.mock("next/image", async () => {
  const ReactModule = await import("react");

  return {
    default: (props: Record<string, unknown>) => {
      const { unoptimized, ...imageProps } = props;
      void unoptimized;

      return ReactModule.createElement("img", imageProps);
    },
  };
});

import { AttachmentPreviewModal } from "@/components/attachment-preview-modal";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

function createTestRenderer() {
  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);
  return { container, root };
}

async function renderModal(root: Root, attachment: Parameters<typeof AttachmentPreviewModal>[0]["attachment"]) {
  await act(async () => {
    root.render(<AttachmentPreviewModal attachment={attachment} onClose={vi.fn()} />);
  });
}

describe("AttachmentPreviewModal", () => {
  beforeEach(() => {
    vi.stubGlobal("PointerEvent", MouseEvent);
    vi.stubGlobal(
      "ResizeObserver",
      class ResizeObserverMock {
        observe() {}
        disconnect() {}
        unobserve() {}
      }
    );
  });

  afterEach(() => {
    document.body.innerHTML = "";
    vi.unstubAllGlobals();
  });

  test("renders an inline audio player for audio attachments", async () => {
    const { root } = createTestRenderer();

    await renderModal(root, {
      kind: "file",
      name: "voice-note.wav",
      mimeType: "audio/wav",
      downloadUrl: "/api/download/audio-1",
    });

    const audio = document.querySelector<HTMLAudioElement>("audio");
    expect(audio).not.toBeNull();
    expect(audio?.getAttribute("src")).toBe("/api/download/audio-1?disposition=inline");
    expect(audio?.getAttribute("aria-label")).toBe("Preview voice-note.wav");
    expect(audio?.controls).toBe(true);
    expect(document.querySelector("video")).toBeNull();

    await act(async () => root.unmount());
  });

  test("renders an inline video player for video attachments", async () => {
    const { root } = createTestRenderer();

    await renderModal(root, {
      kind: "file",
      name: "walkthrough.mp4",
      mimeType: "video/mp4",
      downloadUrl: "/api/download/video-1",
    });

    const video = document.querySelector<HTMLVideoElement>("video");
    expect(video).not.toBeNull();
    expect(video?.getAttribute("src")).toBe("/api/download/video-1?disposition=inline");
    expect(video?.getAttribute("aria-label")).toBe("Preview walkthrough.mp4");
    expect(video?.controls).toBe(true);
    expect(document.querySelector("audio")).toBeNull();

    await act(async () => root.unmount());
  });

  test("shows fallback copy for download-only zip attachments", async () => {
    const { root } = createTestRenderer();

    await renderModal(root, {
      kind: "file",
      name: "release.zip",
      mimeType: "application/zip",
      downloadUrl: "/api/download/zip-1",
    });

    expect(document.body.textContent).toContain(
      "Preview is currently available for image, PDF, audio, and video attachments only."
    );
    expect(document.querySelector("audio")).toBeNull();
    expect(document.querySelector("video")).toBeNull();
    expect(document.querySelector("iframe")).toBeNull();
    expect(document.querySelector("img")).toBeNull();

    await act(async () => root.unmount());
  });
});
