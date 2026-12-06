import Database from "better-sqlite3";
import * as sqliteVec from "sqlite-vec";
import { mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

// Must match the vec0 table below; changing the embedding model requires re-ingest
export const EMBEDDING_DIM = 768;

const dataDir = join(dirname(fileURLToPath(import.meta.url)), "..", "data");
mkdirSync(dataDir, { recursive: true });

export function createDb(path: string) {
  const db = new Database(path);
  db.pragma("journal_mode = WAL");
  db.pragma("foreign_keys = ON");
  initSchema(db);
  return db;
}

export function initSchema(db: Database.Database) {
  sqliteVec.load(db);
  // migration for DBs created before source_url existed
  const docCols = (db.prepare("PRAGMA table_info(documents)").all() as { name: string }[]).map((c) => c.name);
  if (docCols.length > 0 && !docCols.includes("source_url")) {
    db.exec("ALTER TABLE documents ADD COLUMN source_url TEXT");
  }
  db.exec(`
    CREATE TABLE IF NOT EXISTS kbs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS documents (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      kb_id INTEGER NOT NULL REFERENCES kbs(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      kind TEXT NOT NULL CHECK (kind IN ('file','text')),
      status TEXT NOT NULL DEFAULT 'processing' CHECK (status IN ('processing','ready','failed')),
      error TEXT,
      source_url TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS chunks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      doc_id INTEGER NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
      kb_id INTEGER NOT NULL,
      chunk_index INTEGER NOT NULL,
      text TEXT NOT NULL
    );
    CREATE VIRTUAL TABLE IF NOT EXISTS chunk_vecs USING vec0(
      kb_id INTEGER PARTITION KEY,
      embedding float[${EMBEDDING_DIM}]
    );
    CREATE TABLE IF NOT EXISTS settings (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      custom_instructions TEXT NOT NULL DEFAULT '',
      chat_model TEXT NOT NULL DEFAULT 'llama3.2',
      provider_type TEXT NOT NULL DEFAULT 'openai-compatible' CHECK (provider_type IN ('openai-compatible','anthropic')),
      base_url TEXT NOT NULL DEFAULT 'http://localhost:11434/v1',
      api_key TEXT NOT NULL DEFAULT '',
      embedding_model TEXT NOT NULL DEFAULT 'nomic-embed-text'
    );
    INSERT OR IGNORE INTO settings (id) VALUES (1);
  `);
  // migrations for DBs created before provider fields existed
  const settingCols = (db.prepare("PRAGMA table_info(settings)").all() as { name: string }[]).map((c) => c.name);
  if (settingCols.length > 0 && !settingCols.includes("provider_type")) {
    db.exec("ALTER TABLE settings ADD COLUMN provider_type TEXT NOT NULL DEFAULT 'openai-compatible'");
    db.exec("ALTER TABLE settings ADD COLUMN base_url TEXT NOT NULL DEFAULT 'http://localhost:11434/v1'");
    db.exec("ALTER TABLE settings ADD COLUMN api_key TEXT NOT NULL DEFAULT ''");
  }
  // no detached work survives a restart — anything stuck in processing is orphaned
  db.exec("UPDATE documents SET status = 'failed', error = 'Interrupted by server restart' WHERE status = 'processing'");
}

export const db = createDb(join(dataDir, "app.db"));
