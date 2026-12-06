import { describe, expect, it } from "vitest";
import { createDb } from "../db";
import { getSettings, updateSettings } from "./settings.service";

describe("settings service", () => {
  it("returns Ollama defaults before any update", () => {
    const database = createDb(":memory:");
    expect(getSettings(database)).toEqual({
      custom_instructions: "",
      chat_model: "llama3.2",
      provider_type: "openai-compatible",
      base_url: "http://localhost:11434/v1",
      api_key: "",
      embedding_model: "nomic-embed-text",
    });
  });

  it("saves provider configuration and returns updated values", () => {
    const database = createDb(":memory:");
    const updated = updateSettings(database, {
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
    expect(getSettings(database)).toEqual(updated);
  });

  it("rejects an unknown provider type", () => {
    const database = createDb(":memory:");
    expect(() => updateSettings(database, { provider_type: "gemini" as never })).toThrow(/Unknown provider/);
  });

  it("rejects a base URL without a scheme", () => {
    const database = createDb(":memory:");
    expect(() => updateSettings(database, { base_url: "api.openai.com/v1" })).toThrow(/must start with/);
  });

  it("does not change the embedding model", () => {
    const database = createDb(":memory:");
    updateSettings(database, { chat_model: "qwen2.5" });
    expect(getSettings(database).embedding_model).toBe("nomic-embed-text");
  });
});
