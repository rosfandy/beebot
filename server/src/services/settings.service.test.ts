import { afterAll, describe, expect, it } from "vitest";
import { createDb, type Db } from "../db";
import { getSettings, updateSettings } from "./settings.service";

const dbs: Db[] = [];
async function setup() {
  const database = await createDb(":memory:");
  dbs.push(database);
  return database;
}
afterAll(() => Promise.all(dbs.map((d) => d.$disconnect())));

describe("settings service", () => {
  it("returns Ollama defaults before any update", async () => {
    const database = await setup();
    expect(await getSettings(database)).toEqual({
      custom_instructions: "",
      chat_model: "llama3.2",
      provider_type: "openai-compatible",
      base_url: "http://localhost:11434/v1",
      api_key: "",
      embedding_model: "nomic-embed-text",
      media_url: "",
      media_api_key: "",
      media_field: "file",
    });
  });

  it("saves provider configuration and returns updated values", async () => {
    const database = await setup();
    const updated = await updateSettings(database, {
      custom_instructions: "Answer in bullet points",
      provider_type: "anthropic",
      base_url: "https://api.anthropic.com",
      api_key: "sk-ant-test",
      chat_model: "claude-sonnet-4-5",
    });
    expect(updated).toMatchObject({
      provider_type: "anthropic",
      base_url: "https://api.anthropic.com",
      api_key: "sk-ant-test",
      chat_model: "claude-sonnet-4-5",
    });
    expect(await getSettings(database)).toEqual(updated);
  });

  it("rejects an unknown provider type", async () => {
    const database = await setup();
    await expect(updateSettings(database, { provider_type: "gemini" as never })).rejects.toThrow(/Unknown provider/);
  });

  it("rejects a base URL without a scheme", async () => {
    const database = await setup();
    await expect(updateSettings(database, { base_url: "api.openai.com/v1" })).rejects.toThrow(/must start with/);
  });

  it("rejects a media URL without a scheme but accepts an empty one", async () => {
    const database = await setup();
    await expect(updateSettings(database, { media_url: "cdn.openinary.dev/upload" })).rejects.toThrow(/must start with/);
    await updateSettings(database, { media_url: "", media_api_key: "k", media_field: "files" });
    const s = await getSettings(database);
    expect(s.media_url).toBe("");
    expect(s.media_api_key).toBe("k");
    expect(s.media_field).toBe("files");
  });

  it("does not change the embedding model", async () => {
    const database = await setup();
    await updateSettings(database, { chat_model: "qwen2.5" });
    expect((await getSettings(database)).embedding_model).toBe("nomic-embed-text");
  });
});
