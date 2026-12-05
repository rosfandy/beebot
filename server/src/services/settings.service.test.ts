import { describe, expect, it } from "vitest";
import { createDb } from "../db";
import { getSettings, updateSettings } from "./settings.service";

describe("settings service", () => {
  it("returns defaults before any update", () => {
    const database = createDb(":memory:");
    const settings = getSettings(database);
    expect(settings).toEqual({
      custom_instructions: "",
      chat_model: "llama3.2",
      embedding_model: "nomic-embed-text",
    });
  });

  it("saves and returns updated values", () => {
    const database = createDb(":memory:");
    const updated = updateSettings(database, {
      custom_instructions: "Answer in bullet points",
      chat_model: "llama3.2:1b",
    });
    expect(updated.custom_instructions).toBe("Answer in bullet points");
    expect(updated.chat_model).toBe("llama3.2:1b");
    expect(getSettings(database)).toEqual(updated);
  });

  it("does not change the embedding model", () => {
    const database = createDb(":memory:");
    updateSettings(database, { chat_model: "qwen2.5" });
    expect(getSettings(database).embedding_model).toBe("nomic-embed-text");
  });
});
