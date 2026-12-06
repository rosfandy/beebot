import { describe, expect, it, vi } from "vitest";
import { uploadMedia, type MediaConfig } from "./media.service";

const LOCAL: MediaConfig = { url: "", apiKey: "", field: "file" };

describe("media service", () => {
  it("returns null in local mode (url empty) without any network call", async () => {
    const fetchSpy = vi.fn();
    vi.stubGlobal("fetch", fetchSpy);
    expect(await uploadMedia(Buffer.from("x"), "a.txt", "text/plain", LOCAL)).toBeNull();
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("uploads multipart and returns a Cloudinary-style secure_url", async () => {
    const fetchSpy = vi.fn().mockResolvedValue(new Response(JSON.stringify({ secure_url: "http://cdn/x.png" }), { status: 200 }));
    vi.stubGlobal("fetch", fetchSpy);
    const url = await uploadMedia(Buffer.from("x"), "a.txt", "text/plain", { ...LOCAL, url: "http://media.local/upload" });
    expect(url).toBe("http://cdn/x.png");
    const [calledUrl, init] = fetchSpy.mock.calls[0];
    expect(calledUrl).toBe("http://media.local/upload");
    expect(init.body).toBeInstanceOf(FormData);
    expect(init.headers).toBeUndefined(); // no API key configured
  });

  it("accepts a plain {url} JSON response", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({ url: "http://cdn/y.txt" }), { status: 200 })));
    expect(await uploadMedia(Buffer.from("x"), "y.txt", "text/plain", { ...LOCAL, url: "http://media.local/upload" })).toBe("http://cdn/y.txt");
  });

  it("throws a clear error carrying the provider's message", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({ error: "Unsupported file type: a.txt" }), { status: 400 })));
    await expect(uploadMedia(Buffer.from("x"), "a.txt", "text/plain", { ...LOCAL, url: "http://media.local/upload" })).rejects.toThrow(/Unsupported file type/);
  });

  it("throws when the response has no URL", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({ ok: true }), { status: 200 })));
    await expect(uploadMedia(Buffer.from("x"), "z.txt", "text/plain", { ...LOCAL, url: "http://media.local/upload" })).rejects.toThrow(/did not contain a URL/);
  });

  it("supports Openinary: custom field, bearer key, relative files[0].url absolutized", async () => {
    const fetchSpy = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ success: true, files: [{ url: "/t/photo.jpg" }] }), { status: 200 })
    );
    vi.stubGlobal("fetch", fetchSpy);
    const url = await uploadMedia(Buffer.from("x"), "photo.jpg", "image/jpeg", {
      url: "http://media.local/upload",
      apiKey: "oik_test",
      field: "files",
    });
    expect(url).toBe("http://media.local/t/photo.jpg");
    const [, init] = fetchSpy.mock.calls[0];
    expect(init.headers.Authorization).toBe("Bearer oik_test");
    expect(init.body.get("files")).not.toBeNull();
  });
});
