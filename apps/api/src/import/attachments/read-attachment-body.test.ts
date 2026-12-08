import { describe, expect, it } from "vite-plus/test";
import { readAttachmentBody } from "./read-attachment-body";

const respond =
  (body: string | null, init: ResponseInit = {}) =>
  async () =>
    new Response(body, init);

const limit = (maxBytes: number, fallbackType?: string) => ({
  maxBytes,
  signal: new AbortController().signal,
  fallbackType,
});

describe("readAttachmentBody", () => {
  it("reads the file and its content type", async () => {
    const body = await readAttachmentBody(
      respond("hello", {
        headers: { "content-type": "Text/Plain; charset=utf-8" },
      }),
      limit(10),
    );
    expect(body).toMatchObject({ ok: true, contentType: "text/plain" });
    expect(body.ok && new TextDecoder().decode(body.bytes)).toBe("hello");
  });

  it("stops at the size limit, with or without a declared length", async () => {
    expect(
      await readAttachmentBody(
        respond("x", { headers: { "content-length": "99" } }),
        limit(10),
      ),
    ).toEqual({ ok: false, reason: "too-large" });
    expect(await readAttachmentBody(respond("0123456789A"), limit(10))).toEqual(
      {
        ok: false,
        reason: "too-large",
      },
    );
  });

  it("reports failed, empty and thrown downloads", async () => {
    expect(
      await readAttachmentBody(respond("no", { status: 403 }), limit(10)),
    ).toEqual({ ok: false, reason: "failed" });
    expect(await readAttachmentBody(respond(""), limit(10))).toEqual({
      ok: false,
      reason: "failed",
    });
    expect(
      await readAttachmentBody(async () => {
        throw new Error("offline");
      }, limit(10)),
    ).toEqual({ ok: false, reason: "failed" });
  });

  it("uses the source's type when the download has none", async () => {
    const body = await readAttachmentBody(
      async () => new Response(new Uint8Array([1, 2, 3])),
      limit(10, "image/png"),
    );
    expect(body).toMatchObject({ ok: true, contentType: "image/png" });
  });

  it("gives up when the signal ends a download the source never finishes", async () => {
    const controller = new AbortController();
    const hanging = readAttachmentBody(() => new Promise<Response>(() => {}), {
      maxBytes: 10,
      signal: controller.signal,
    });
    controller.abort();
    expect(await hanging).toEqual({ ok: false, reason: "failed" });
  });

  it("cancels a body that stops sending", async () => {
    const controller = new AbortController();
    let cancelled = false;
    const stalled = new ReadableStream<Uint8Array>({
      start(stream) {
        stream.enqueue(new Uint8Array([1]));
      },
      cancel() {
        cancelled = true;
      },
    });
    const reading = readAttachmentBody(async () => new Response(stalled), {
      maxBytes: 10,
      signal: controller.signal,
    });
    await new Promise((resolve) => setTimeout(resolve, 10));
    controller.abort();
    expect(await reading).toEqual({ ok: false, reason: "failed" });
    expect(cancelled).toBe(true);
  });
});
