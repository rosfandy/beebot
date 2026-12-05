import { afterEach, describe, expect, it, vi } from "vitest";
import { getMediaUploadUrl, uploadMedia } from "./media.service";

const ENV_KEY = "MEDIA_UPLOAD_URL";

afterEach(() => {
  delete process.env[ENV_KEY];
  vi.unstubAllGlobals();
});

describe("media service", () => {
  it("returns null in local mode (env unset) without any network call", async () => {
    const fetchSpy = vi.fn();
    vi.stubGlobal("fetch", fetchSpy);
    expect(await uploadMedia(Buffer.from("x"), "a.txt", "text/plain")).toBeNull();
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(getMediaUploadUrl()).toBeUndefined();
  });

  it("uploads multipart and returns a Cloudinary-style secure_url", async () => {
    process.env[ENV_KEY] = "http://media.local/upload";
    const fetchSpy = vi.fn().mockResolvedValue(new Response(JSON.stringify({ secure_url: "http://cdn/x.png" }), { status: 200 }));
    vi.stubGlobal("fetch", fetchSpy);
    const url = await uploadMedia(Buffer.from("x"), "a.txt", "text/plain");
    expect(url).toBe("http://cdn/x.png");
    const [calledUrl, init] = fetchSpy.mock.calls[0];
    expect(calledUrl).toBe("http://media.local/upload");
    expect(init.body).toBeInstanceOf(FormData);
  });

  it("accepts a plain {url} JSON response", async () => {
    process.env[ENV_KEY] = "http://media.local/upload";
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({ url: "http://cdn/y.txt" }), { status: 200 })));
    expect(await uploadMedia(Buffer.from("x"), "y.txt", "text/plain")).toBe("http://cdn/y.txt");
  });

  it("throws a clear error when the media service fails", async () => {
    process.env[ENV_KEY] = "http://media.local/upload";
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("boom", { status: 500 })));
    await expect(uploadMedia(Buffer.from("x"), "z.txt", "text/plain")).rejects.toThrow(/Media upload failed/);
  });

  it("throws when the response has no URL", async () => {
    process.env[ENV_KEY] = "http://media.local/upload";
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({ ok: true }), { status: 200 })));
    await expect(uploadMedia(Buffer.from("x"), "z.txt", "text/plain")).rejects.toThrow(/did not contain a URL/);
  });
});
