import { cleanContentType } from "./clean-content-type";

export type AttachmentBody =
  | { ok: true; bytes: Uint8Array; contentType: string }
  | { ok: false; reason: "too-large" | "failed" };

type ReadOptions = {
  maxBytes: number;
  /** Ends the download, even when the source ignores it. */
  signal: AbortSignal;
  fallbackType?: string;
};

function untilAborted(signal: AbortSignal): Promise<never> {
  const aborted = new Promise<never>((_, reject) => {
    if (signal.aborted) reject(signal.reason);
    signal.addEventListener("abort", () => reject(signal.reason), {
      once: true,
    });
  });
  // Settled by whichever comes first; the loser must not surface as unhandled.
  aborted.catch(() => undefined);
  return aborted;
}

async function readBytes(
  body: ReadableStream<Uint8Array>,
  maxBytes: number,
  aborted: Promise<never>,
): Promise<Uint8Array | "too-large" | "failed"> {
  const chunks: Uint8Array[] = [];
  let total = 0;
  const reader = body.getReader();
  try {
    for (;;) {
      const { done, value } = await Promise.race([reader.read(), aborted]);
      if (done) break;
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel().catch(() => undefined);
        return "too-large";
      }
      chunks.push(value);
    }
  } catch {
    await reader.cancel().catch(() => undefined);
    return "failed";
  }
  if (total === 0) return "failed";

  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return bytes;
}

/** Downloads a file, stopping as soon as it is larger than `maxBytes` or the signal ends it. */
export async function readAttachmentBody(
  download: (signal: AbortSignal) => Promise<Response>,
  { maxBytes, signal, fallbackType }: ReadOptions,
): Promise<AttachmentBody> {
  const aborted = untilAborted(signal);
  let response: Response;
  try {
    const pending = Promise.resolve().then(() => download(signal));
    // A download that finishes after the deadline still holds a connection.
    pending
      .then((late) => {
        if (signal.aborted) return late.body?.cancel();
      })
      .catch(() => undefined);
    response = await Promise.race([pending, aborted]);
  } catch {
    return { ok: false, reason: "failed" };
  }
  if (!response.ok || !response.body) {
    await response.body?.cancel().catch(() => undefined);
    return { ok: false, reason: "failed" };
  }
  const declared = Number(response.headers.get("content-length"));
  if (Number.isFinite(declared) && declared > maxBytes) {
    await response.body.cancel().catch(() => undefined);
    return { ok: false, reason: "too-large" };
  }

  const bytes = await readBytes(response.body, maxBytes, aborted);
  if (typeof bytes === "string") return { ok: false, reason: bytes };

  const header = cleanContentType(response.headers.get("content-type"));
  return {
    ok: true,
    bytes,
    contentType:
      header === "application/octet-stream" && fallbackType
        ? cleanContentType(fallbackType)
        : header,
  };
}
