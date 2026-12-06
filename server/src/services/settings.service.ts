import type { Database } from "better-sqlite3";
import type { db as appDb } from "../db";

export type ProviderType = "openai-compatible" | "anthropic";

export interface Settings {
  custom_instructions: string;
  chat_model: string;
  provider_type: ProviderType;
  base_url: string;
  api_key: string;
  embedding_model: string;
}

const PROVIDERS: ProviderType[] = ["openai-compatible", "anthropic"];

export function getSettings(database: Database | typeof appDb): Settings {
  // Schema seeds row id=1, so this always returns a row
  return database
    .prepare("SELECT custom_instructions, chat_model, provider_type, base_url, api_key, embedding_model FROM settings WHERE id = 1")
    .get() as Settings;
}

export function updateSettings(
  database: Database | typeof appDb,
  patch: Partial<Settings>
): Settings {
  const current = getSettings(database);

  const provider_type = patch.provider_type ?? current.provider_type;
  if (!PROVIDERS.includes(provider_type)) {
    throw new Error(`Unknown provider "${provider_type}" — expected ${PROVIDERS.join(" or ")}`);
  }
  const base_url = (patch.base_url ?? current.base_url).trim();
  if (!/^https?:\/\//.test(base_url)) {
    throw new Error("Provider URL must start with http:// or https://");
  }

  const next: Settings = {
    custom_instructions: patch.custom_instructions ?? current.custom_instructions,
    chat_model: (patch.chat_model ?? current.chat_model).trim() || current.chat_model,
    provider_type,
    base_url,
    api_key: patch.api_key ?? current.api_key,
    embedding_model: current.embedding_model, // read-only: embeddings always run locally via Ollama
  };
  database
    .prepare(
      "UPDATE settings SET custom_instructions = ?, chat_model = ?, provider_type = ?, base_url = ?, api_key = ? WHERE id = 1"
    )
    .run(next.custom_instructions, next.chat_model, next.provider_type, next.base_url, next.api_key);
  return next;
}
