import { afterEach, describe, expect, it, vi } from "vitest";
import { listModels } from "./ollama.service";

afterEach(() => vi.unstubAllGlobals());

describe("ollama service", () => {
  it("returns sorted model names from /api/tags", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({ models: [{ name: "llama3.2" }, { name: "nomic-embed-text" }] }), { status: 200 })));
    expect(await listModels()).toEqual(["llama3.2", "nomic-embed-text"]);
  });

  it("gives an actionable error when Ollama is unreachable", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("fetch failed")));
    await expect(listModels()).rejects.toThrow(/is it running/);
  });

  it("gives an error payload when the fetch fails (HTTP error)", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("down", { status: 500 })));
    await expect(listModels()).rejects.toThrow(/returned 500/);
  });
});
