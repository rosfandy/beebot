import type { Setting } from "@prisma/client";
import type { Db } from "../db";

export type ProviderType = "openai-compatible" | "anthropic";

export interface Settings {
  custom_instructions: string;
  chat_model: string;
  provider_type: ProviderType;
  base_url: string;
  api_key: string;
  embedding_model: string;
  media_url: string;
  media_api_key: string;
  media_field: string;
}

const PROVIDERS: ProviderType[] = ["openai-compatible", "anthropic"];

function toSettings(row: Setting): Settings {
  return {
    custom_instructions: row.customInstructions,
    chat_model: row.chatModel,
    provider_type: row.providerType as ProviderType,
    base_url: row.baseUrl,
    api_key: row.apiKey,
    embedding_model: row.embeddingModel,
    media_url: row.mediaUrl,
    media_api_key: row.mediaApiKey,
    media_field: row.mediaField,
  };
}

export async function getSettings(database: Db): Promise<Settings> {
  // Schema seeds row id=1 via upsert, so this always returns a row
  return toSettings(await database.setting.upsert({ where: { id: 1 }, update: {}, create: {} }));
}

export async function updateSettings(database: Db, patch: Partial<Settings>): Promise<Settings> {
  const current = await getSettings(database);

  const provider_type = patch.provider_type ?? current.provider_type;
  if (!PROVIDERS.includes(provider_type)) {
    throw new Error(`Unknown provider "${provider_type}" — expected ${PROVIDERS.join(" or ")}`);
  }
  const base_url = (patch.base_url ?? current.base_url).trim();
  if (!/^https?:\/\//.test(base_url)) {
    throw new Error("Provider URL must start with http:// or https://");
  }
  const media_url = (patch.media_url ?? current.media_url).trim();
  if (media_url && !/^https?:\/\//.test(media_url)) {
    throw new Error("Media upload URL must start with http:// or https://");
  }

  const next: Settings = {
    custom_instructions: patch.custom_instructions ?? current.custom_instructions,
    chat_model: (patch.chat_model ?? current.chat_model).trim() || current.chat_model,
    provider_type,
    base_url,
    api_key: patch.api_key ?? current.api_key,
    embedding_model: current.embedding_model, // read-only: embeddings always run locally via Ollama
    media_url, // empty = local mode: uploads stay on the machine
    media_api_key: patch.media_api_key ?? current.media_api_key,
    media_field: (patch.media_field ?? current.media_field).trim() || current.media_field,
  };
  await database.setting.update({
    where: { id: 1 },
    data: {
      customInstructions: next.custom_instructions,
      chatModel: next.chat_model,
      providerType: next.provider_type,
      baseUrl: next.base_url,
      apiKey: next.api_key,
      embeddingModel: next.embedding_model,
      mediaUrl: next.media_url,
      mediaApiKey: next.media_api_key,
      mediaField: next.media_field,
    },
  });
  return next;
}
