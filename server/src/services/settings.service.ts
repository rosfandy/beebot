import type { Database } from "better-sqlite3";
import type { db as appDb } from "../db";

export interface Settings {
  custom_instructions: string;
  chat_model: string;
  embedding_model: string;
}

export function getSettings(database: Database | typeof appDb): Settings {
  // Schema seeds row id=1, so this always returns a row
  return database.prepare("SELECT custom_instructions, chat_model, embedding_model FROM settings WHERE id = 1").get() as Settings;
}

export function updateSettings(
  database: Database | typeof appDb,
  patch: Partial<Pick<Settings, "custom_instructions" | "chat_model">>
): Settings {
  const current = getSettings(database);
  const next = {
    custom_instructions: patch.custom_instructions ?? current.custom_instructions,
    chat_model: patch.chat_model ?? current.chat_model,
    embedding_model: current.embedding_model, // read-only: changing it requires re-ingest
  };
  database
    .prepare("UPDATE settings SET custom_instructions = ?, chat_model = ? WHERE id = 1")
    .run(next.custom_instructions, next.chat_model);
  return next;
}
